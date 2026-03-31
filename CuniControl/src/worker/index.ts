import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  exchangeCodeForSessionToken,
  getOAuthRedirectUrl,
  authMiddleware,
  deleteSession,
  getCurrentUser,
  MOCHA_SESSION_TOKEN_COOKIE_NAME,
} from "@getmocha/users-service/backend";
import { getCookie, setCookie } from "hono/cookie";
import webpush from "web-push";

const app = new Hono<{ Bindings: Env }>();

// v2.0 - Updated deployment
app.use("/*", cors());

// Add no-cache headers to all API responses
app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  c.header("Pragma", "no-cache");
  c.header("Expires", "0");
});

// Authentication endpoints
app.get("/api/oauth/google/redirect_url", async (c) => {
  const redirectUrl = await getOAuthRedirectUrl("google", {
    apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
    apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
  });

  return c.json({ redirectUrl }, 200);
});

app.post("/api/sessions", async (c) => {
  try {
    const body = await c.req.json();

    if (!body.code) {
      console.error('[AUTH] No authorization code provided');
      return c.json({ error: "No authorization code provided" }, 400);
    }

    console.log('[AUTH] Exchanging code for session token...');
    const sessionToken = await exchangeCodeForSessionToken(body.code, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });

    console.log('[AUTH] Session token obtained successfully');
    setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
      maxAge: 60 * 24 * 60 * 60, // 60 days
    });

    return c.json({ success: true }, 200);
  } catch (error) {
    console.error('[AUTH] Error in /api/sessions:', error);
    return c.json({ 
      error: "Error al completar el inicio de sesión. Por favor, intenta nuevamente.",
      details: error instanceof Error ? error.message : String(error)
    }, 500);
  }
});

app.get("/api/users/me", async (c) => {
  const sessionToken = getCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME);

  if (!sessionToken) {
    return c.json({ user: null }, 200);
  }

  try {
    const user = await getCurrentUser(sessionToken, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });

    // Auto-create user record in database if they don't exist
    if (user) {
      const db = c.env.DB;
      const existingUser = await db.prepare("SELECT id, email FROM users WHERE mocha_user_id = ?").bind(user.id).first() as any;
      
      if (!existingUser) {
        console.log('[API] /api/users/me - Creating new user:', user.id, user.email);
        await db.prepare(`
          INSERT INTO users (mocha_user_id, tipo_plan, email) 
          VALUES (?, ?, ?)
        `).bind(user.id, 'Básico', user.email || null).run();
        console.log('[API] /api/users/me - User created successfully with Básico plan');
      } else if (!existingUser.email && user.email) {
        // Update email if missing
        await db.prepare("UPDATE users SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(user.email, existingUser.id).run();
        console.log('[API] /api/users/me - Updated email for user:', existingUser.id);
      }
    }

    return c.json({ user }, 200);
  } catch (error) {
    console.error('[API] /api/users/me - Error:', error);
    return c.json({ user: null }, 200);
  }
});

app.get("/api/logout", async (c) => {
  const sessionToken = getCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME);

  if (typeof sessionToken === "string") {
    await deleteSession(sessionToken, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });
  }

  setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, "", {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: 0,
  });

  return c.json({ success: true }, 200);
});

// Get all rabbits (protected)
app.get("/api/rabbits", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const rabbits = await db.prepare(`
    SELECT 
      r.*,
      pm.name as parent_male_name,
      pf.name as parent_female_name
    FROM rabbits r
    LEFT JOIN rabbits pm ON r.parent_male_id = pm.id
    LEFT JOIN rabbits pf ON r.parent_female_id = pf.id
    WHERE r.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
    ORDER BY r.created_at DESC
  `).bind(mochaUser.id).all();
  return c.json(rabbits.results);
});

// Get single rabbit (protected)
app.get("/api/rabbits/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const rabbit = await db.prepare(`
    SELECT 
      r.*,
      pm.name as parent_male_name,
      pf.name as parent_female_name
    FROM rabbits r
    LEFT JOIN rabbits pm ON r.parent_male_id = pm.id
    LEFT JOIN rabbits pf ON r.parent_female_id = pf.id
    WHERE r.id = ? AND r.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!rabbit) {
    return c.json({ error: "Conejo no encontrado" }, 404);
  }
  
  // Get siblings if this rabbit has a litter_id (only from same user)
  if (rabbit.litter_id) {
    const siblings = await db.prepare(`
      SELECT id, name, ear_tag, sex 
      FROM rabbits 
      WHERE litter_id = ? AND id != ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
    `).bind(rabbit.litter_id, id, mochaUser.id).all();
    rabbit.siblings = siblings.results;
  }
  
  return c.json(rabbit);
});

// Create rabbit
app.post("/api/rabbits", authMiddleware, async (c) => {
  try {
    const db = c.env.DB;
    const body = await c.req.json();
    const mochaUser = c.get("user");
    
    if (!mochaUser) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    
    console.log('[API] Creating rabbit for user:', mochaUser.id, mochaUser.email);
    
    // Get or create user record using helper function
    const user = await getOrCreateUser(db, mochaUser);
    
    if (!user) {
      console.error('[API] Failed to get or create user in /api/rabbits');
      return c.json({ error: "No se pudo crear el perfil de usuario. Por favor, intenta cerrar sesión e iniciar sesión nuevamente." }, 500);
    }
    
    console.log('[API] User record found/created, checking plan limits');
    
    // Check plan limits for Básico users
    if (user.tipo_plan === 'Básico') {
      const count = await db.prepare("SELECT COUNT(*) as count FROM rabbits WHERE user_id = ?").bind(user.id).first() as any;
      
      if (count && (count.count as number) >= 10) {
        return c.json({ 
          error: 'Límite alcanzado. Pásate a Premium para registrar más de 10 conejos',
          limitReached: true 
        }, 400);
      }
    }
    
    console.log('[API] Inserting rabbit into database');
    const result = await db.prepare(`
      INSERT INTO rabbits (name, ear_tag, sex, breed, birth_date, weight, color, status, notes, user_id, parent_male_id, parent_female_id, left_ear_tattoo, photo_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      body.name,
      body.ear_tag,
      body.sex,
      body.breed,
      body.birth_date,
      body.weight || null,
      body.color || '',
      body.status || 'active',
      body.notes || null,
      user.id,
      body.parent_male_id || null,
      body.parent_female_id || null,
      body.left_ear_tattoo || null,
      body.photo_url || null
    ).run();
    
    console.log('[API] Rabbit created with ID:', result.meta.last_row_id);
    const newRabbit = await db.prepare("SELECT * FROM rabbits WHERE id = ?").bind(result.meta.last_row_id).first();
    return c.json(newRabbit, 201);
  } catch (error) {
    console.error('[API] Error creating rabbit:', error);
    return c.json({ 
      error: "Error al crear el conejo. Por favor, intenta nuevamente.",
      details: error instanceof Error ? error.message : String(error)
    }, 500);
  }
});

// Update rabbit (protected)
app.put("/api/rabbits/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify rabbit belongs to user
  const existingRabbit = await db.prepare(`
    SELECT id FROM rabbits WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!existingRabbit) {
    return c.json({ error: "Conejo no encontrado" }, 404);
  }
  
  // Build dynamic update query based on provided fields
  const updates: string[] = [];
  const values: any[] = [];
  
  if (body.name !== undefined) {
    updates.push('name = ?');
    values.push(body.name);
  }
  if (body.ear_tag !== undefined) {
    updates.push('ear_tag = ?');
    values.push(body.ear_tag);
  }
  if (body.sex !== undefined) {
    updates.push('sex = ?');
    values.push(body.sex);
  }
  if (body.breed !== undefined) {
    updates.push('breed = ?');
    values.push(body.breed);
  }
  if (body.birth_date !== undefined) {
    updates.push('birth_date = ?');
    values.push(body.birth_date);
  }
  if (body.weight !== undefined) {
    updates.push('weight = ?');
    values.push(body.weight || null);
  }
  if (body.color !== undefined) {
    updates.push('color = ?');
    values.push(body.color);
  }
  if (body.status !== undefined) {
    updates.push('status = ?');
    values.push(body.status);
  }
  if (body.notes !== undefined) {
    updates.push('notes = ?');
    values.push(body.notes || null);
  }
  if (body.parent_male_id !== undefined) {
    updates.push('parent_male_id = ?');
    values.push(body.parent_male_id || null);
  }
  if (body.parent_female_id !== undefined) {
    updates.push('parent_female_id = ?');
    values.push(body.parent_female_id || null);
  }
  if (body.sold_to !== undefined) {
    updates.push('sold_to = ?');
    values.push(body.sold_to || null);
  }
  if (body.sold_date !== undefined) {
    updates.push('sold_date = ?');
    values.push(body.sold_date || null);
  }
  if (body.sale_price !== undefined) {
    updates.push('sale_price = ?');
    values.push(body.sale_price || null);
  }
  if (body.photo_url !== undefined) {
    updates.push('photo_url = ?');
    values.push(body.photo_url || null);
  }
  if (body.left_ear_tattoo !== undefined) {
    updates.push('left_ear_tattoo = ?');
    values.push(body.left_ear_tattoo || null);
  }
  
  if (updates.length === 0) {
    return c.json({ error: "No fields to update" }, 400);
  }
  
  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(id);
  
  const sql = `UPDATE rabbits SET ${updates.join(', ')} WHERE id = ?`;
  await db.prepare(sql).bind(...values).run();
  
  const updatedRabbit = await db.prepare("SELECT * FROM rabbits WHERE id = ?").bind(id).first();
  return c.json(updatedRabbit);
});

// Delete rabbit (protected)
app.delete("/api/rabbits/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Only delete if rabbit belongs to user
  await db.prepare(`
    DELETE FROM rabbits WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).run();
  return c.json({ success: true });
});

// Get all breedings (protected)
app.get("/api/breedings", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const breedings = await db.prepare(`
    SELECT 
      b.*,
      m.name as male_name,
      m.ear_tag as male_ear_tag,
      f.name as female_name,
      f.ear_tag as female_ear_tag
    FROM breedings b
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE b.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
    ORDER BY b.breeding_date DESC
  `).bind(mochaUser.id).all();
  return c.json(breedings.results);
});

// Get single breeding (protected)
app.get("/api/breedings/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const breeding = await db.prepare(`
    SELECT 
      b.*,
      m.name as male_name,
      m.ear_tag as male_ear_tag,
      f.name as female_name,
      f.ear_tag as female_ear_tag
    FROM breedings b
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE b.id = ? AND b.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!breeding) {
    return c.json({ error: "Cruce no encontrado" }, 404);
  }
  
  return c.json(breeding);
});

// Create breeding (protected)
app.post("/api/breedings", authMiddleware, async (c) => {
  const db = c.env.DB;
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  // Calculate expected birth date (31 days from breeding)
  // Parse date as local date to avoid timezone issues
  const [year, month, day] = body.breeding_date.split('-').map(Number);
  const breedingDate = new Date(year, month - 1, day);
  const expectedBirthDate = new Date(breedingDate);
  expectedBirthDate.setDate(expectedBirthDate.getDate() + 31);
  
  // Format back to YYYY-MM-DD
  const expectedYear = expectedBirthDate.getFullYear();
  const expectedMonth = String(expectedBirthDate.getMonth() + 1).padStart(2, '0');
  const expectedDay = String(expectedBirthDate.getDate()).padStart(2, '0');
  
  const result = await db.prepare(`
    INSERT INTO breedings (male_id, female_id, breeding_date, expected_birth_date, status, notes, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.male_id,
    body.female_id,
    body.breeding_date,
    `${expectedYear}-${expectedMonth}-${expectedDay}`,
    'pending',
    body.notes || null,
    user.id
  ).run();
  
  // Update female status to pregnant
  await db.prepare("UPDATE rabbits SET status = 'pregnant' WHERE id = ?").bind(body.female_id).run();
  
  const newBreeding = await db.prepare(`
    SELECT 
      b.*,
      m.name as male_name,
      m.ear_tag as male_ear_tag,
      f.name as female_name,
      f.ear_tag as female_ear_tag
    FROM breedings b
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE b.id = ?
  `).bind(result.meta.last_row_id).first();
  
  return c.json(newBreeding, 201);
});

// Update breeding (protected)
app.put("/api/breedings/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  await db.prepare(`
    UPDATE breedings 
    SET male_id = ?, female_id = ?, breeding_date = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(
    body.male_id,
    body.female_id,
    body.breeding_date,
    body.status,
    body.notes || null,
    id,
    mochaUser.id
  ).run();
  
  const updatedBreeding = await db.prepare(`
    SELECT 
      b.*,
      m.name as male_name,
      m.ear_tag as male_ear_tag,
      f.name as female_name,
      f.ear_tag as female_ear_tag
    FROM breedings b
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE b.id = ?
  `).bind(id).first();
  
  return c.json(updatedBreeding);
});

// Delete breeding (protected)
app.delete("/api/breedings/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Get the breeding to update the female's status if needed (only if owned by user)
  const breeding = await db.prepare(`
    SELECT female_id, status FROM breedings 
    WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!breeding) {
    return c.json({ error: "Cruce no encontrado" }, 404);
  }
  
  if (breeding.status === 'pending') {
    // Update female status back to active if breeding was pending
    await db.prepare("UPDATE rabbits SET status = 'active' WHERE id = ?").bind(breeding.female_id).run();
  }
  
  await db.prepare(`
    DELETE FROM breedings WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).run();
  return c.json({ success: true });
});

// Get all litters (protected)
app.get("/api/litters", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const litters = await db.prepare(`
    SELECT 
      l.*,
      m.name as male_name,
      f.name as female_name
    FROM litters l
    LEFT JOIN breedings b ON l.breeding_id = b.id
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE l.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
    ORDER BY l.birth_date DESC
  `).bind(mochaUser.id).all();
  return c.json(litters.results);
});

// Generate tattoo preview for litter
app.post("/api/litters/preview-tattoos", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const body = await c.req.json();
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  const { birth_date, alive_kits } = body;
  
  // Get ranch initials for right ear tattoo
  const ranchInitials = user.ranch_initials || '';
  
  // Generate left ear tattoo codes
  // Parse date as local date to avoid timezone issues
  const [year, month, day] = birth_date.split('-').map(Number);
  const birthDate = new Date(year, month - 1, day);
  const yearDigit = birthDate.getFullYear() % 10; // Last digit of year
  const monthStr = String(birthDate.getMonth() + 1).padStart(2, '0'); // Month 01-12
  
  // Find the next available sequential number for this month/year
  const prefix = `${yearDigit}${monthStr}`;
  
  // Get all existing tattoos that match this prefix from user's rabbits
  const existingTattoos = await db.prepare(
    `SELECT left_ear_tattoo FROM rabbits 
     WHERE user_id = ? AND left_ear_tattoo LIKE ?
     ORDER BY left_ear_tattoo DESC`
  ).bind(user.id, `${prefix}%`).all();
  
  // Find the highest sequential number
  let nextSequential = 1;
  if (existingTattoos.results.length > 0) {
    const lastTattoo = existingTattoos.results[0].left_ear_tattoo as string;
    if (lastTattoo && lastTattoo.length === 5) {
      const lastNumber = parseInt(lastTattoo.substring(3));
      if (!isNaN(lastNumber)) {
        nextSequential = lastNumber + 1;
      }
    }
  }
  
  // Generate tattoo codes for each kit
  const tattoos = [];
  for (let i = 0; i < alive_kits; i++) {
    const sequential = String(nextSequential + i).padStart(2, '0');
    tattoos.push({
      left_ear: `${prefix}${sequential}`,
      right_ear: ranchInitials,
    });
  }
  
  return c.json({
    tattoos,
    ranch_initials: ranchInitials,
    has_ranch_config: !!ranchInitials,
  });
});

// Create litter (protected)
app.post("/api/litters", authMiddleware, async (c) => {
  const db = c.env.DB;
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  // Check if user wants unique tattoos (defaults to false)
  const useUniqueTattoos = body.use_unique_tattoos === true;
  
  const result = await db.prepare(`
    INSERT INTO litters (breeding_id, birth_date, total_kits, alive_kits, dead_kits, weaning_date, notes, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.breeding_id,
    body.birth_date,
    body.total_kits,
    body.alive_kits,
    body.dead_kits || 0,
    body.weaning_date || null,
    body.notes || null,
    user.id
  ).run();
  
  const litterId = result.meta.last_row_id;
  
  // Update breeding status
  await db.prepare(`
    UPDATE breedings 
    SET status = 'completed', actual_birth_date = ?
    WHERE id = ?
  `).bind(body.birth_date, body.breeding_id).run();
  
  // Get breeding info to create kits
  const breeding = await db.prepare(`
    SELECT b.*, m.name as male_name, m.breed as male_breed, m.user_id as user_id, f.name as female_name, f.breed as female_breed
    FROM breedings b
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE b.id = ?
  `).bind(body.breeding_id).first() as any;
  
  if (breeding) {
    // Update female status back to active
    await db.prepare("UPDATE rabbits SET status = 'active' WHERE id = ?").bind(breeding.female_id).run();
    
    let ranchInitials = '';
    let nextSequential = 1;
    let prefix = '';
    
    // Only generate tattoo codes if user wants unique tattoos
    if (useUniqueTattoos) {
      // Get ranch initials
      ranchInitials = user.ranch_initials || '';
      
      // Generate tattoo codes
      // Parse date as local date to avoid timezone issues
      const [year, month, day] = body.birth_date.split('-').map(Number);
      const birthDate = new Date(year, month - 1, day);
      const yearDigit = birthDate.getFullYear() % 10;
      const monthStr = String(birthDate.getMonth() + 1).padStart(2, '0');
      prefix = `${yearDigit}${monthStr}`;
      
      // Find next sequential number
      const existingTattoos = await db.prepare(
        `SELECT left_ear_tattoo FROM rabbits 
         WHERE user_id = ? AND left_ear_tattoo LIKE ?
         ORDER BY left_ear_tattoo DESC`
      ).bind(user.id, `${prefix}%`).all();
      
      if (existingTattoos.results.length > 0) {
        const lastTattoo = existingTattoos.results[0].left_ear_tattoo as string;
        if (lastTattoo && lastTattoo.length === 5) {
          const lastNumber = parseInt(lastTattoo.substring(3));
          if (!isNaN(lastNumber)) {
            nextSequential = lastNumber + 1;
          }
        }
      }
    }
    
    // Create individual rabbit records for each alive kit
    for (let i = 1; i <= body.alive_kits; i++) {
      const kitName = `${breeding.female_name} - Gazapo ${i}`;
      const earTag = `${breeding.female_id}-${litterId}-${i}`;
      
      // Only assign tattoos if useUniqueTattoos is true
      const leftEarTattoo = useUniqueTattoos ? `${prefix}${String(nextSequential + i - 1).padStart(2, '0')}` : null;
      const rightEarTattoo = useUniqueTattoos ? ranchInitials : null;
      
      await db.prepare(`
        INSERT INTO rabbits (
          name, ear_tag, sex, breed, birth_date, color, status, notes,
          litter_id, parent_male_id, parent_female_id, user_id,
          left_ear_tattoo, right_ear_tattoo
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        kitName,
        earTag,
        'female', // Default to female, can be updated later
        breeding.male_breed || breeding.female_breed,
        body.birth_date,
        'Por determinar',
        'active',
        `Camada de ${breeding.female_name} × ${breeding.male_name}`,
        litterId,
        breeding.male_id,
        breeding.female_id,
        breeding.user_id,
        leftEarTattoo,
        rightEarTattoo
      ).run();
    }
  }
  
  const newLitter = await db.prepare(`
    SELECT 
      l.*,
      m.name as male_name,
      f.name as female_name
    FROM litters l
    LEFT JOIN breedings b ON l.breeding_id = b.id
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE l.id = ?
  `).bind(litterId).first();
  
  return c.json(newLitter, 201);
});

// Get single litter (protected)
app.get("/api/litters/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const litter = await db.prepare(`
    SELECT 
      l.*,
      m.name as male_name,
      f.name as female_name
    FROM litters l
    LEFT JOIN breedings b ON l.breeding_id = b.id
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE l.id = ? AND l.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!litter) {
    return c.json({ error: "Camada no encontrada" }, 404);
  }
  
  return c.json(litter);
});

// Update litter (protected)
app.put("/api/litters/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  await db.prepare(`
    UPDATE litters 
    SET breeding_id = ?, birth_date = ?, total_kits = ?, alive_kits = ?, 
        dead_kits = ?, weaning_date = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(
    body.breeding_id,
    body.birth_date,
    body.total_kits,
    body.alive_kits,
    body.dead_kits || 0,
    body.weaning_date || null,
    body.notes || null,
    id,
    mochaUser.id
  ).run();
  
  const updatedLitter = await db.prepare(`
    SELECT 
      l.*,
      m.name as male_name,
      f.name as female_name
    FROM litters l
    LEFT JOIN breedings b ON l.breeding_id = b.id
    LEFT JOIN rabbits m ON b.male_id = m.id
    LEFT JOIN rabbits f ON b.female_id = f.id
    WHERE l.id = ?
  `).bind(id).first();
  
  return c.json(updatedLitter);
});

// Delete litter (protected)
app.delete("/api/litters/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify litter belongs to user
  const litter = await db.prepare(`
    SELECT id FROM litters WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!litter) {
    return c.json({ error: "Camada no encontrada" }, 404);
  }
  
  // Delete associated kits first (only user's kits)
  await db.prepare(`
    DELETE FROM rabbits WHERE litter_id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).run();
  
  await db.prepare(`
    DELETE FROM litters WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).run();
  return c.json({ success: true });
});

// Helper function to get or create user
async function getOrCreateUser(db: D1Database, mochaUser: any) {
  try {
    // First, try to find existing user
    let user = await db.prepare("SELECT * FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
    
    if (user) {
      // Update email if not set
      if (!user.email && mochaUser.email) {
        await db.prepare("UPDATE users SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(mochaUser.email, user.id).run();
        user.email = mochaUser.email;
      }
      console.log('[API] Found existing user:', user.id, user.email, 'Plan:', user.tipo_plan);
      return user;
    }
    
    // Auto-create user if they don't exist
    console.log('[API] Creating new user via getOrCreateUser:', mochaUser.id, mochaUser.email);
    const result = await db.prepare(`
      INSERT INTO users (mocha_user_id, tipo_plan, email) 
      VALUES (?, ?, ?)
    `).bind(mochaUser.id, 'Básico', mochaUser.email || null).run();
    
    // Return the newly created user
    user = await db.prepare("SELECT * FROM users WHERE id = ?").bind(result.meta.last_row_id).first();
    console.log('[API] User created with Básico plan, ID:', user?.id);
    return user;
  } catch (error) {
    console.error('[API] Error in getOrCreateUser:', error);
    return null;
  }
}

// Complete user registration
app.post("/api/users/complete-registration", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const body = await c.req.json();
  
  if (!mochaUser) {
    console.log('[API] /api/users/complete-registration - No mocha user');
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  if (!body.name || !body.name.trim()) {
    return c.json({ error: "El nombre es obligatorio" }, 400);
  }
  
  console.log('[API] /api/users/complete-registration - User:', mochaUser.id, mochaUser.email, 'Name:', body.name);
  
  // Check if user already exists
  let user = await db.prepare("SELECT * FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
  
  if (!user) {
    // Create new user with registration data
    console.log('[API] /api/users/complete-registration - Creating NEW user in database');
    const result = await db.prepare(`
      INSERT INTO users (mocha_user_id, tipo_plan, email, name, phone, location) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      mochaUser.id, 
      'Básico', 
      mochaUser.email || null,
      body.name,
      body.phone || null,
      body.location || null
    ).run();
    console.log('[API] /api/users/complete-registration - User CREATED with ID:', result.meta.last_row_id);
  } else {
    // Update existing user with registration data
    console.log('[API] /api/users/complete-registration - Updating existing user:', user.id);
    await db.prepare(`
      UPDATE users 
      SET name = ?, phone = ?, location = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      body.name,
      body.phone || null,
      body.location || null,
      user.id
    ).run();
  }
  
  return c.json({ success: true });
});

// Get user plan info
app.get("/api/users/plan", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  
  if (!user) {
    return c.json({ error: "Failed to create user" }, 500);
  }
  
  // Check if Premium plan has expired
  let currentPlan = user.tipo_plan;
  let premiumExpired = false;
  
  if (user.tipo_plan === 'Premium' && user.premium_start_date) {
    // Parse dates as local dates to avoid timezone issues
    const [startYear, startMonth, startDay] = user.premium_start_date.split('-').map(Number);
    const startDate = new Date(startYear, startMonth - 1, startDay);
    const today = new Date();
    const daysDiff = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // If more than 30 days have passed, downgrade to Básico
    if (daysDiff >= 30) {
      await db.prepare("UPDATE users SET tipo_plan = 'Básico', updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(user.id).run();
      currentPlan = 'Básico';
      premiumExpired = true;
    }
  }
  
  const rabbitCount = await db.prepare("SELECT COUNT(*) as count FROM rabbits WHERE user_id = ?").bind(user.id).first() as any;
  
  return c.json({
    tipo_plan: currentPlan,
    rabbit_count: rabbitCount?.count || 0,
    limit: currentPlan === 'Básico' ? 10 : null,
    is_admin: mochaUser.email === 'saikopr1@gmail.com',
    premium_start_date: user.premium_start_date,
    premium_expired: premiumExpired,
  });
});

// Get user profile
app.get("/api/users/profile", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    console.log('[API] /api/users/profile - No mocha user found');
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  console.log('[API] /api/users/profile - Getting profile for:', mochaUser.id, mochaUser.email);
  const user = await getOrCreateUser(db, mochaUser);
  
  if (!user) {
    console.error('[API] /api/users/profile - Failed to get or create user');
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  console.log('[API] /api/users/profile - Returning profile for user ID:', user.id);
  return c.json({
    name: user.name,
    email: user.email,
    phone: user.phone,
    location: user.location,
    ranch_name: user.ranch_name,
    ranch_initials: user.ranch_initials,
  });
});

// Update user profile
app.put("/api/users/profile", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const body = await c.req.json();
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  await db.prepare(`
    UPDATE users 
    SET name = ?, phone = ?, location = ?, ranch_name = ?, ranch_initials = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(
    body.name || null,
    body.phone || null,
    body.location || null,
    body.ranch_name || null,
    body.ranch_initials || null,
    user.id
  ).run();
  
  const updatedUser = await db.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first() as any;
  
  if (!updatedUser) {
    return c.json({ error: "Failed to get updated user" }, 500);
  }
  
  return c.json({
    name: updatedUser.name,
    email: updatedUser.email,
    phone: updatedUser.phone,
    location: updatedUser.location,
    ranch_name: updatedUser.ranch_name,
    ranch_initials: updatedUser.ranch_initials,
  });
});



// Admin endpoint - Get all users with their data
app.get("/api/admin/users", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  console.log('[ADMIN v2] Fetching users - Admin:', mochaUser?.email);
  
  // Only saikopr1@gmail.com has admin access
  if (!mochaUser || mochaUser.email !== 'saikopr1@gmail.com') {
    console.log('[ADMIN v2] Access denied for:', mochaUser?.email);
    return c.json({ error: "Unauthorized - Admin access required" }, 403);
  }
  
  try {
    // Query all users with rabbit counts
    const query = `
      SELECT 
        u.id,
        u.mocha_user_id,
        u.email,
        u.tipo_plan,
        u.name,
        u.phone,
        u.location,
        u.created_at,
        u.updated_at,
        u.premium_start_date,
        COUNT(r.id) as rabbit_count
      FROM users u
      LEFT JOIN rabbits r ON r.user_id = u.id
      GROUP BY u.id, u.mocha_user_id, u.email, u.tipo_plan, u.name, u.phone, u.location, u.created_at, u.updated_at, u.premium_start_date
      ORDER BY u.created_at DESC
    `;
    
    const result = await db.prepare(query).all();
    console.log('[ADMIN v2] Query executed - Found', result.results.length, 'users');
    
    return c.json(result.results);
  } catch (error) {
    console.error('[ADMIN v2] Error fetching users:', error);
    return c.json({ error: "Failed to fetch users" }, 500);
  }
});

// Update user plan (admin only)
app.put("/api/admin/users/:id/plan", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const userId = c.req.param("id");
  const body = await c.req.json();
  
  console.log('[ADMIN API] Update plan request - User ID:', userId, 'New plan:', body.tipo_plan, 'Admin:', mochaUser?.email);
  
  if (!mochaUser || mochaUser.email !== 'saikopr1@gmail.com') {
    console.log('[ADMIN API] Access denied - User email:', mochaUser?.email);
    return c.json({ error: "Unauthorized - Admin access required" }, 403);
  }
  
  try {
    // If upgrading to Premium, set the start date to today
    if (body.tipo_plan === 'Premium') {
      const today = new Date().toISOString().split('T')[0];
      console.log('[ADMIN API] Upgrading to Premium - Start date:', today);
      await db.prepare("UPDATE users SET tipo_plan = ?, premium_start_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(body.tipo_plan, today, userId).run();
    } else {
      console.log('[ADMIN API] Downgrading to Básico');
      // If downgrading, clear the premium start date
      await db.prepare("UPDATE users SET tipo_plan = ?, premium_start_date = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(body.tipo_plan, userId).run();
    }
    
    const updatedUser = await db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first();
    console.log('[ADMIN API] Plan updated successfully:', updatedUser);
    return c.json(updatedUser);
  } catch (error) {
    console.error('[ADMIN API] Error updating plan:', error);
    return c.json({ error: "Database error" }, 500);
  }
});

// Delete user (admin only)
app.delete("/api/admin/users/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const userId = c.req.param("id");
  
  if (!mochaUser || mochaUser.email !== 'saikopr1@gmail.com') {
    return c.json({ error: "Unauthorized - Admin access required" }, 403);
  }
  
  // PASO 1: Obtener todos los IDs de conejos del usuario
  const userRabbits = await db.prepare("SELECT id FROM rabbits WHERE user_id = ?").bind(userId).all();
  const rabbitIds = userRabbits.results.map((r: any) => r.id);
  
  if (rabbitIds.length > 0) {
    // PASO 2: Obtener todos los breeding_ids relacionados con los conejos del usuario
    const userBreedings = await db.prepare(`
      SELECT id FROM breedings WHERE male_id IN (${rabbitIds.join(',')}) OR female_id IN (${rabbitIds.join(',')})
    `).all();
    const breedingIds = userBreedings.results.map((b: any) => b.id);
    
    // PASO 3: Eliminar todas las camadas relacionadas con esos cruces
    if (breedingIds.length > 0) {
      await db.prepare(`DELETE FROM litters WHERE breeding_id IN (${breedingIds.join(',')})`).run();
    }
    
    // PASO 4: Eliminar todos los cruces del usuario
    await db.prepare(`DELETE FROM breedings WHERE male_id IN (${rabbitIds.join(',')}) OR female_id IN (${rabbitIds.join(',')})`).run();
    
    // PASO 5: Eliminar todos los conejos del usuario (incluyendo gazapos de camadas)
    await db.prepare("DELETE FROM rabbits WHERE user_id = ?").bind(userId).run();
  }
  
  // PASO 6: Eliminar el registro del usuario
  await db.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
  
  // Los datos ahora están completamente eliminados de la base de datos D1 en el servidor
  // SQLite/D1 automáticamente libera el espacio mediante su sistema de VACUUM
  return c.json({ 
    success: true,
    message: 'Usuario y todos sus datos eliminados del servidor',
    deleted: {
      user_id: userId,
      rabbits: rabbitIds.length
    }
  });
});

// Upload rabbit photo (protected)
app.post("/api/rabbits/:id/photo", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify rabbit belongs to user
  const rabbit = await db.prepare(`
    SELECT id FROM rabbits WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!rabbit) {
    return c.json({ error: "Conejo no encontrado" }, 404);
  }
  
  try {
    console.log('[PHOTO] Starting photo upload for rabbit:', id);
    
    // Parse JSON body with base64 photo
    const body = await c.req.json();
    const { photo, filename: originalFilename, mimeType } = body;
    
    console.log('[PHOTO] Received photo data, mimeType:', mimeType);
    
    if (!photo || typeof photo !== 'string') {
      console.log('[PHOTO] No photo data received');
      return c.json({ error: "No se encontró la imagen" }, 400);
    }
    
    // Extract base64 data from data URL
    const base64Match = photo.match(/^data:([^;]+);base64,(.+)$/);
    if (!base64Match) {
      console.log('[PHOTO] Invalid base64 format');
      return c.json({ error: "Formato de imagen inválido" }, 400);
    }
    
    const detectedMimeType = base64Match[1];
    const base64Data = base64Match[2];
    
    // Convert base64 to ArrayBuffer
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    console.log('[PHOTO] Decoded image, size:', bytes.length, 'bytes');
    
    // Generate unique filename
    const timestamp = Date.now();
    const extension = originalFilename?.split('.').pop() || 'jpg';
    const r2Filename = `rabbits/${id}/${timestamp}.${extension}`;
    
    console.log('[PHOTO] Uploading to R2:', r2Filename);
    
    // Upload to R2
    await c.env.R2_BUCKET.put(r2Filename, bytes.buffer, {
      httpMetadata: {
        contentType: detectedMimeType || mimeType || 'image/jpeg',
      },
    });
    
    console.log('[PHOTO] Upload successful, updating database');
    
    // Update database with photo URL
    const photoUrl = `/api/photos/${r2Filename}`;
    await db.prepare(`
      UPDATE rabbits SET photo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(photoUrl, id).run();
    
    console.log('[PHOTO] Photo URL saved:', photoUrl);
    
    return c.json({ photo_url: photoUrl });
  } catch (error) {
    console.error('[PHOTO] Error uploading photo:', error);
    return c.json({ error: "Error al subir la foto: " + (error as Error).message }, 500);
  }
});

// Get rabbit photo
app.get("/api/photos/*", async (c) => {
  const key = c.req.path.replace('/api/photos/', '');
  
  try {
    const object = await c.env.R2_BUCKET.get(key);
    
    if (!object) {
      return c.json({ error: "Foto no encontrada" }, 404);
    }
    
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("Cache-Control", "public, max-age=31536000");
    
    return c.body(object.body, { headers });
  } catch (error) {
    console.error('Error fetching photo:', error);
    return c.json({ error: "Error al obtener la foto" }, 500);
  }
});

// ==================== WEIGHT HISTORY ENDPOINTS ====================

// Get weight history for a rabbit (protected)
app.get("/api/rabbits/:id/weight-history", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify rabbit belongs to user
  const rabbit = await db.prepare(`
    SELECT id FROM rabbits WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!rabbit) {
    return c.json({ error: "Conejo no encontrado" }, 404);
  }
  
  // Get weight history ordered by date (newest first)
  const weights = await db.prepare(`
    SELECT * FROM weight_history 
    WHERE rabbit_id = ? 
    ORDER BY weight_date DESC, created_at DESC
  `).bind(id).all();
  
  return c.json(weights.results);
});

// Add weight entry (protected)
app.post("/api/rabbits/:id/weight-history", authMiddleware, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const body = await c.req.json();
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify rabbit belongs to user
  const rabbit = await db.prepare(`
    SELECT id FROM rabbits WHERE id = ? AND user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(id, mochaUser.id).first();
  
  if (!rabbit) {
    return c.json({ error: "Conejo no encontrado" }, 404);
  }
  
  // Insert weight entry
  const result = await db.prepare(`
    INSERT INTO weight_history (rabbit_id, weight, weight_date, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).bind(id, body.weight, body.weight_date, body.notes || null).run();
  
  const newWeight = await db.prepare("SELECT * FROM weight_history WHERE id = ?").bind(result.meta.last_row_id).first();
  
  // Also update the legacy weight field for backward compatibility
  await db.prepare(`
    UPDATE rabbits SET weight = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).bind(body.weight, id).run();
  
  return c.json(newWeight);
});

// Delete weight entry (protected)
app.delete("/api/rabbits/:rabbitId/weight-history/:weightId", authMiddleware, async (c) => {
  const db = c.env.DB;
  const rabbitId = c.req.param("rabbitId");
  const weightId = c.req.param("weightId");
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  // Verify rabbit belongs to user and weight entry belongs to rabbit
  const weight = await db.prepare(`
    SELECT wh.id 
    FROM weight_history wh
    JOIN rabbits r ON wh.rabbit_id = r.id
    WHERE wh.id = ? AND wh.rabbit_id = ? AND r.user_id = (SELECT id FROM users WHERE mocha_user_id = ?)
  `).bind(weightId, rabbitId, mochaUser.id).first();
  
  if (!weight) {
    return c.json({ error: "Registro de peso no encontrado" }, 404);
  }
  
  await db.prepare("DELETE FROM weight_history WHERE id = ?").bind(weightId).run();
  
  return c.json({ success: true });
});

// ==================== MARKETPLACE ENDPOINTS ====================

// Get all marketplace posts with comments
app.get("/api/marketplace/posts", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  const isAdmin = mochaUser.email === 'saikopr1@gmail.com';
  
  try {
    // Get all posts with user info
    const postsResult = await db.prepare(`
      SELECT 
        p.*,
        u.name as user_name,
        u.email as user_email
      FROM marketplace_posts p
      LEFT JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `).all();
    
    // Get all comments
    const commentsResult = await db.prepare(`
      SELECT 
        c.*,
        u.name as user_name,
        u.email as user_email
      FROM marketplace_comments c
      LEFT JOIN users u ON c.user_id = u.id
      ORDER BY c.created_at ASC
    `).all();
    
    // Group comments by post_id
    const commentsByPost = new Map<number, any[]>();
    for (const comment of commentsResult.results) {
      const postId = comment.post_id as number;
      if (!commentsByPost.has(postId)) {
        commentsByPost.set(postId, []);
      }
      commentsByPost.get(postId)!.push(comment);
    }
    
    // Attach comments to posts
    const posts = postsResult.results.map((post: any) => ({
      ...post,
      comments: commentsByPost.get(post.id) || [],
    }));
    
    return c.json({
      posts,
      current_user_id: user?.id || null,
      is_admin: isAdmin,
    });
  } catch (error) {
    console.error('[MARKETPLACE] Error fetching posts:', error);
    return c.json({ error: "Error al obtener las publicaciones" }, 500);
  }
});

// Create marketplace post
app.post("/api/marketplace/posts", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const body = await c.req.json();
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  try {
    let photoUrl = body.photo_url;
    
    // If photo is a base64 data URL, upload to R2
    if (photoUrl && photoUrl.startsWith('data:')) {
      const base64Match = photoUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (base64Match) {
        const mimeType = base64Match[1];
        const base64Data = base64Match[2];
        
        // Convert base64 to ArrayBuffer
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        // Generate unique filename
        const timestamp = Date.now();
        const extension = mimeType.split('/')[1] || 'jpg';
        const r2Filename = `marketplace/${user.id}/${timestamp}.${extension}`;
        
        // Upload to R2
        await c.env.R2_BUCKET.put(r2Filename, bytes.buffer, {
          httpMetadata: { contentType: mimeType },
        });
        
        photoUrl = `/api/photos/${r2Filename}`;
      }
    }
    
    const result = await db.prepare(`
      INSERT INTO marketplace_posts (user_id, title, description, post_type, price, photo_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      user.id,
      body.title,
      body.description || null,
      body.post_type || 'general',
      body.price || null,
      photoUrl || null
    ).run();
    
    const newPost = await db.prepare("SELECT * FROM marketplace_posts WHERE id = ?").bind(result.meta.last_row_id).first();
    
    // Send push notification to all users about new post
    try {
      const subscriptions = await db.prepare(
        "SELECT * FROM push_subscriptions"
      ).all();
      
      const postAuthorName = user.ranch_name || user.name || 'Un usuario';
      const postTypeText = body.post_type === 'sale' ? 'Venta' : 
                          body.post_type === 'wanted' ? 'Busco' : 'Publicación';
      
      const notificationPayload = JSON.stringify({
        title: `📢 Nueva ${postTypeText}`,
        body: `${postAuthorName}: ${body.title}`,
        url: '/home?tab=community',
        tag: `post-${result.meta.last_row_id}`,
        postId: result.meta.last_row_id
      });
      
      for (const sub of subscriptions.results) {
        // Don't send notification to the post author
        if (sub.user_id !== user.id) {
          try {
            await sendPushNotification(sub, notificationPayload);
          } catch (error) {
            console.error('[PUSH] Error sending to subscription:', error);
          }
        }
      }
      
      console.log(`[PUSH] Sent new post notifications to ${subscriptions.results.length - 1} users`);
    } catch (error) {
      console.error('[PUSH] Error sending new post notifications:', error);
    }
    
    return c.json(newPost, 201);
  } catch (error) {
    console.error('[MARKETPLACE] Error creating post:', error);
    return c.json({ error: "Error al crear la publicación" }, 500);
  }
});

// Edit marketplace post (owner only)
app.put("/api/marketplace/posts/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const postId = c.req.param("id");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  
  // Check ownership
  const post = await db.prepare("SELECT user_id FROM marketplace_posts WHERE id = ?").bind(postId).first() as any;
  
  if (!post) {
    return c.json({ error: "Publicación no encontrada" }, 404);
  }
  
  if (post.user_id !== user?.id) {
    return c.json({ error: "No tienes permiso para editar esta publicación" }, 403);
  }
  
  try {
    const body = await c.req.json();
    const { title, description, post_type, price } = body;
    
    await db.prepare(`
      UPDATE marketplace_posts 
      SET title = ?, description = ?, post_type = ?, price = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(title, description, post_type, price, postId).run();
    
    const updatedPost = await db.prepare("SELECT * FROM marketplace_posts WHERE id = ?").bind(postId).first();
    
    return c.json(updatedPost);
  } catch (error) {
    console.error('[MARKETPLACE] Error updating post:', error);
    return c.json({ error: "Error al actualizar la publicación" }, 500);
  }
});

// Delete marketplace post (owner or admin)
app.delete("/api/marketplace/posts/:id", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const postId = c.req.param("id");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  const isAdmin = mochaUser.email === 'saikopr1@gmail.com';
  
  // Check ownership
  const post = await db.prepare("SELECT user_id FROM marketplace_posts WHERE id = ?").bind(postId).first() as any;
  
  if (!post) {
    return c.json({ error: "Publicación no encontrada" }, 404);
  }
  
  if (post.user_id !== user?.id && !isAdmin) {
    return c.json({ error: "No tienes permiso para eliminar esta publicación" }, 403);
  }
  
  try {
    // Delete comments first
    await db.prepare("DELETE FROM marketplace_comments WHERE post_id = ?").bind(postId).run();
    // Delete post
    await db.prepare("DELETE FROM marketplace_posts WHERE id = ?").bind(postId).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[MARKETPLACE] Error deleting post:', error);
    return c.json({ error: "Error al eliminar la publicación" }, 500);
  }
});

// Block/unblock marketplace post (admin only)
app.put("/api/marketplace/posts/:id/block", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const postId = c.req.param("id");
  
  if (!mochaUser || mochaUser.email !== 'saikopr1@gmail.com') {
    return c.json({ error: "Unauthorized - Admin access required" }, 403);
  }
  
  const post = await db.prepare("SELECT is_blocked FROM marketplace_posts WHERE id = ?").bind(postId).first() as any;
  
  if (!post) {
    return c.json({ error: "Publicación no encontrada" }, 404);
  }
  
  try {
    const newBlockedState = post.is_blocked ? 0 : 1;
    await db.prepare("UPDATE marketplace_posts SET is_blocked = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(newBlockedState, postId).run();
    
    return c.json({ success: true, is_blocked: newBlockedState === 1 });
  } catch (error) {
    console.error('[MARKETPLACE] Error blocking post:', error);
    return c.json({ error: "Error al bloquear la publicación" }, 500);
  }
});

// Add comment to post
app.post("/api/marketplace/posts/:id/comments", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const postId = c.req.param("id");
  const body = await c.req.json();
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  // Check if post exists and is not blocked
  const post = await db.prepare("SELECT id, is_blocked FROM marketplace_posts WHERE id = ?").bind(postId).first() as any;
  
  if (!post) {
    return c.json({ error: "Publicación no encontrada" }, 404);
  }
  
  if (post.is_blocked) {
    return c.json({ error: "No se pueden agregar comentarios a publicaciones bloqueadas" }, 403);
  }
  
  try {
    const result = await db.prepare(`
      INSERT INTO marketplace_comments (post_id, user_id, content)
      VALUES (?, ?, ?)
    `).bind(postId, user.id, body.content).run();
    
    const newComment = await db.prepare("SELECT * FROM marketplace_comments WHERE id = ?").bind(result.meta.last_row_id).first();
    
    // Create notification for post owner (only if commenter is not the owner)
    const postOwner = await db.prepare("SELECT user_id FROM marketplace_posts WHERE id = ?").bind(postId).first() as any;
    if (postOwner && postOwner.user_id !== user.id) {
      await db.prepare(`
        INSERT INTO notifications (user_id, post_id, comment_id, commenter_id)
        VALUES (?, ?, ?, ?)
      `).bind(postOwner.user_id, postId, result.meta.last_row_id, user.id).run();
      
      // Send push notification if user has subscription
      try {
        const subscriptions = await db.prepare(
          "SELECT * FROM push_subscriptions WHERE user_id = ?"
        ).bind(postOwner.user_id).all();
        
        if (subscriptions && subscriptions.results && subscriptions.results.length > 0) {
          const postTitle = post.title || 'tu publicación';
          const userName = user.ranch_name || user.name || 'Alguien';
          
          for (const sub of subscriptions.results) {
            try {
              const pushSubscription = {
                endpoint: sub.endpoint,
                keys: {
                  p256dh: sub.p256dh,
                  auth: sub.auth
                }
              };
              
              const payload = JSON.stringify({
                title: 'Nuevo comentario',
                body: `${userName} comentó en "${postTitle}"`,
                tag: `comment-${result.meta.last_row_id}`,
                url: '/home?tab=community'
              });
              
              await sendPushNotification(pushSubscription, payload);
            } catch (pushError) {
              console.error('[PUSH] Error sending to subscription:', pushError);
            }
          }
        }
      } catch (pushError) {
        console.error('[PUSH] Error sending push notifications:', pushError);
      }
    }
    
    return c.json(newComment, 201);
  } catch (error) {
    console.error('[MARKETPLACE] Error adding comment:', error);
    return c.json({ error: "Error al agregar el comentario" }, 500);
  }
});

// Delete comment (owner or admin - soft delete)
app.delete("/api/marketplace/posts/:postId/comments/:commentId", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const commentId = c.req.param("commentId");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  const isAdmin = mochaUser.email === 'saikopr1@gmail.com';
  
  // Check ownership
  const comment = await db.prepare("SELECT user_id FROM marketplace_comments WHERE id = ?").bind(commentId).first() as any;
  
  if (!comment) {
    return c.json({ error: "Comentario no encontrado" }, 404);
  }
  
  if (comment.user_id !== user?.id && !isAdmin) {
    return c.json({ error: "No tienes permiso para eliminar este comentario" }, 403);
  }
  
  try {
    // Soft delete - mark as deleted
    await db.prepare("UPDATE marketplace_comments SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(commentId).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[MARKETPLACE] Error deleting comment:', error);
    return c.json({ error: "Error al eliminar el comentario" }, 500);
  }
});

// Get user's notifications
app.get("/api/notifications", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  try {
    const notifications = await db.prepare(`
      SELECT 
        n.*,
        p.title as post_title,
        c.content as comment_content,
        u.name as commenter_name,
        u.ranch_name as commenter_ranch
      FROM notifications n
      JOIN marketplace_posts p ON n.post_id = p.id
      JOIN marketplace_comments c ON n.comment_id = c.id
      JOIN users u ON n.commenter_id = u.id
      WHERE n.user_id = ?
      ORDER BY n.created_at DESC
      LIMIT 50
    `).bind(user.id).all();
    
    return c.json(notifications.results || []);
  } catch (error) {
    console.error('[NOTIFICATIONS] Error fetching notifications:', error);
    return c.json({ error: "Error al obtener notificaciones" }, 500);
  }
});

// Get unread notification count
app.get("/api/notifications/unread-count", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  try {
    const result = await db.prepare(
      "SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0"
    ).bind(user.id).first() as any;
    
    return c.json({ count: result?.count || 0 });
  } catch (error) {
    console.error('[NOTIFICATIONS] Error fetching unread count:', error);
    return c.json({ error: "Error al obtener contador" }, 500);
  }
});

// Mark notification as read
app.put("/api/notifications/:id/read", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  const notificationId = c.req.param("id");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  try {
    await db.prepare(
      "UPDATE notifications SET is_read = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"
    ).bind(notificationId, user.id).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[NOTIFICATIONS] Error marking notification as read:', error);
    return c.json({ error: "Error al marcar notificación" }, 500);
  }
});

// Mark all notifications as read
app.put("/api/notifications/read-all", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  if (!user) {
    return c.json({ error: "Failed to get user" }, 500);
  }
  
  try {
    await db.prepare(
      "UPDATE notifications SET is_read = 1, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND is_read = 0"
    ).bind(user.id).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[NOTIFICATIONS] Error marking all as read:', error);
    return c.json({ error: "Error al marcar notificaciones" }, 500);
  }
});

// ==================== END MARKETPLACE ENDPOINTS ====================

// Get statistics (protected - user's own stats)
app.get("/api/stats", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const userIdSubquery = "(SELECT id FROM users WHERE mocha_user_id = ?)";
  
  const totalRabbits = await db.prepare(`SELECT COUNT(*) as count FROM rabbits WHERE user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const males = await db.prepare(`SELECT COUNT(*) as count FROM rabbits WHERE sex = 'male' AND user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const females = await db.prepare(`SELECT COUNT(*) as count FROM rabbits WHERE sex = 'female' AND user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const pregnant = await db.prepare(`SELECT COUNT(*) as count FROM rabbits WHERE status = 'pregnant' AND user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const activeBreedings = await db.prepare(`SELECT COUNT(*) as count FROM breedings WHERE status = 'pending' AND user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const totalLitters = await db.prepare(`SELECT COUNT(*) as count FROM litters WHERE user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  const totalKits = await db.prepare(`SELECT SUM(total_kits) as sum FROM litters WHERE user_id = ${userIdSubquery}`).bind(mochaUser.id).first();
  
  return c.json({
    total_rabbits: totalRabbits?.count || 0,
    males: males?.count || 0,
    females: females?.count || 0,
    pregnant: pregnant?.count || 0,
    active_breedings: activeBreedings?.count || 0,
    total_litters: totalLitters?.count || 0,
    total_kits: totalKits?.sum || 0,
  });
});

// Push notification helper function
async function sendPushNotification(subscription: any, payload: string) {
  try {
    // VAPID keys - these match the public key in usePushNotifications.ts
    const vapidPublicKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQklXua4wV3g';
    const vapidPrivateKey = 'iXg5KMG6Hx0JjmNi64KZxz3-4mCIJMvvkKP-hIqgEHs';
    
    webpush.setVapidDetails(
      'mailto:support@getmocha.com',
      vapidPublicKey,
      vapidPrivateKey
    );
    
    console.log('[PUSH] Attempting to send notification');
    console.log('[PUSH] Endpoint:', subscription.endpoint);
    console.log('[PUSH] Payload:', payload);
    
    const result = await webpush.sendNotification(subscription, payload);
    console.log('[PUSH] Notification sent successfully:', result);
    return result;
  } catch (error: any) {
    console.error('[PUSH] Error sending notification:', error);
    console.error('[PUSH] Subscription that failed:', JSON.stringify(subscription));
    
    // If subscription is invalid, we should remove it from database
    if (error?.statusCode === 410 || error?.statusCode === 404) {
      console.log('[PUSH] Subscription is expired or invalid');
    }
    
    throw error;
  }
}

// Subscribe to push notifications
app.post("/api/push-subscriptions", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const user = await getOrCreateUser(db, mochaUser);
  const body = await c.req.json();
  
  try {
    // Delete existing subscription with same endpoint
    await db.prepare(
      "DELETE FROM push_subscriptions WHERE endpoint = ?"
    ).bind(body.endpoint).run();
    
    // Insert new subscription
    await db.prepare(`
      INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
      VALUES (?, ?, ?, ?)
    `).bind(user.id, body.endpoint, body.keys.p256dh, body.keys.auth).run();
    
    return c.json({ success: true }, 201);
  } catch (error) {
    console.error('[PUSH] Error saving subscription:', error);
    return c.json({ error: "Error al guardar la suscripción" }, 500);
  }
});

// Unsubscribe from push notifications
app.delete("/api/push-subscriptions", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  const body = await c.req.json();
  
  try {
    await db.prepare(
      "DELETE FROM push_subscriptions WHERE endpoint = ?"
    ).bind(body.endpoint).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[PUSH] Error deleting subscription:', error);
    return c.json({ error: "Error al eliminar la suscripción" }, 500);
  }
});

// Check for upcoming important dates and send push notifications
app.post("/api/notifications/check-important-dates", authMiddleware, async (c) => {
  const db = c.env.DB;
  const mochaUser = c.get("user");
  
  if (!mochaUser) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  
  try {
    // Get user from database
    const user = await db.prepare(
      "SELECT * FROM users WHERE mocha_user_id = ?"
    ).bind(mochaUser.id).first() as any;
    
    if (!user) {
      return c.json({ error: "User not found" }, 404);
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Get subscriptions for this user
    const subscriptions = await db.prepare(
      "SELECT * FROM push_subscriptions WHERE user_id = ?"
    ).bind(user.id).all();
    
    if (!subscriptions || !subscriptions.results || subscriptions.results.length === 0) {
      return c.json({ message: "No subscriptions found" });
    }
    
    let notificationsSent = 0;
    
    // Check for upcoming births (next 3 days)
    const breedings = await db.prepare(`
      SELECT b.*, r.name as female_name
      FROM breedings b
      LEFT JOIN rabbits r ON b.female_id = r.id
      WHERE b.user_id = ? AND b.status = 'pending' AND b.expected_birth_date IS NOT NULL
    `).bind(user.id).all();
    
    if (breedings && breedings.results) {
      for (const breeding of breedings.results as any[]) {
        const expectedDate = new Date(breeding.expected_birth_date);
        expectedDate.setHours(0, 0, 0, 0);
        
        const diffTime = expectedDate.getTime() - today.getTime();
        const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        // Send notification for births in 0, 1, 2, or 3 days
        if (daysUntil >= 0 && daysUntil <= 3) {
          const femaleName = breeding.female_name || 'Coneja';
          let message = '';
          
          if (daysUntil === 0) {
            message = `¡Parto de ${femaleName} programado para HOY!`;
          } else if (daysUntil === 1) {
            message = `Parto de ${femaleName} programado para mañana`;
          } else {
            message = `Parto de ${femaleName} en ${daysUntil} días`;
          }
          
          // Send to all user subscriptions
          for (const sub of subscriptions.results as any[]) {
            try {
              const pushSubscription = {
                endpoint: sub.endpoint,
                keys: {
                  p256dh: sub.p256dh,
                  auth: sub.auth
                }
              };
              
              const payload = JSON.stringify({
                title: '🐰 Recordatorio de Parto',
                body: message,
                tag: `birth-${breeding.id}-${breeding.expected_birth_date}`,
                url: '/home?tab=breedings'
              });
              
              await sendPushNotification(pushSubscription, payload);
              notificationsSent++;
            } catch (error) {
              console.error('[PUSH] Error sending birth notification:', error);
            }
          }
        }
      }
    }
    
    // Check for upcoming weanings (next 3 days)
    const litters = await db.prepare(`
      SELECT l.*, r.name as female_name
      FROM litters l
      LEFT JOIN rabbits r ON l.female_id = r.id
      WHERE l.user_id = ? AND l.weaning_date IS NOT NULL AND l.alive_kits > 0
    `).bind(user.id).all();
    
    if (litters && litters.results) {
      for (const litter of litters.results as any[]) {
        const weaningDate = new Date(litter.weaning_date);
        weaningDate.setHours(0, 0, 0, 0);
        
        const diffTime = weaningDate.getTime() - today.getTime();
        const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        // Send notification for weanings in 0, 1, 2, or 3 days
        if (daysUntil >= 0 && daysUntil <= 3) {
          const femaleName = litter.female_name || 'Camada';
          let message = '';
          
          if (daysUntil === 0) {
            message = `¡Destete de ${femaleName} programado para HOY! (${litter.alive_kits} gazapos)`;
          } else if (daysUntil === 1) {
            message = `Destete de ${femaleName} programado para mañana (${litter.alive_kits} gazapos)`;
          } else {
            message = `Destete de ${femaleName} en ${daysUntil} días (${litter.alive_kits} gazapos)`;
          }
          
          // Send to all user subscriptions
          for (const sub of subscriptions.results as any[]) {
            try {
              const pushSubscription = {
                endpoint: sub.endpoint,
                keys: {
                  p256dh: sub.p256dh,
                  auth: sub.auth
                }
              };
              
              const payload = JSON.stringify({
                title: '👶 Recordatorio de Destete',
                body: message,
                tag: `weaning-${litter.id}-${litter.weaning_date}`,
                url: '/home?tab=litters'
              });
              
              await sendPushNotification(pushSubscription, payload);
              notificationsSent++;
            } catch (error) {
              console.error('[PUSH] Error sending weaning notification:', error);
            }
          }
        }
      }
    }
    
    return c.json({ 
      success: true, 
      notificationsSent,
      message: `${notificationsSent} notificaciones enviadas`
    });
  } catch (error) {
    console.error('[NOTIFICATIONS] Error checking important dates:', error);
    return c.json({ error: "Error al verificar fechas importantes" }, 500);
  }
});

// ========================================
// CHAT ENDPOINTS
// ========================================

// Get all chat rooms
app.get("/api/chat/rooms", authMiddleware, async (c) => {
  try {
    const mochaUser = c.get("user");
    if (!mochaUser) {
      return c.json({ error: "No autenticado" }, 401);
    }
    const db = c.env.DB;

    // Get user from database
    const user = await db.prepare("SELECT id, is_admin FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
    
    if (!user) {
      return c.json({ error: "Usuario no encontrado" }, 404);
    }

    // Get all rooms with message counts
    const rooms = await db.prepare(`
      SELECT 
        r.id,
        r.name,
        r.room_type,
        r.description,
        COUNT(m.id) as message_count,
        MAX(m.created_at) as last_message_at
      FROM chat_rooms r
      LEFT JOIN chat_messages m ON r.id = m.room_id AND m.is_deleted = 0
      GROUP BY r.id
      ORDER BY r.id
    `).all();

    return c.json({ 
      rooms: rooms.results,
      current_user_id: user.id,
      is_admin: user.is_admin === 1
    });
  } catch (error) {
    console.error('[CHAT] Error fetching rooms:', error);
    return c.json({ error: "Error al cargar las salas" }, 500);
  }
});

// Get messages for a specific room
app.get("/api/chat/rooms/:roomId/messages", authMiddleware, async (c) => {
  try {
    const mochaUser = c.get("user");
    if (!mochaUser) {
      return c.json({ error: "No autenticado" }, 401);
    }
    const db = c.env.DB;
    const roomId = c.req.param("roomId");

    // Get user from database
    const user = await db.prepare("SELECT id, is_admin FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
    
    if (!user) {
      return c.json({ error: "Usuario no encontrado" }, 404);
    }

    // Get messages with user info
    const messages = await db.prepare(`
      SELECT 
        m.*,
        u.name as user_name,
        u.email as user_email
      FROM chat_messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.room_id = ?
      ORDER BY m.created_at ASC
    `).bind(roomId).all();

    return c.json({ messages: messages.results });
  } catch (error) {
    console.error('[CHAT] Error fetching messages:', error);
    return c.json({ error: "Error al cargar los mensajes" }, 500);
  }
});

// Send a message
app.post("/api/chat/rooms/:roomId/messages", authMiddleware, async (c) => {
  try {
    const mochaUser = c.get("user");
    if (!mochaUser) {
      return c.json({ error: "No autenticado" }, 401);
    }
    const db = c.env.DB;
    const roomId = c.req.param("roomId");
    const body = await c.req.json();

    // Get user from database
    const user = await db.prepare("SELECT id FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
    
    if (!user) {
      return c.json({ error: "Usuario no encontrado" }, 404);
    }

    const { content, photo_url, price } = body;

    if (!content || content.trim().length === 0) {
      return c.json({ error: "El mensaje no puede estar vacío" }, 400);
    }

    // Insert message
    const result = await db.prepare(`
      INSERT INTO chat_messages (room_id, user_id, content, photo_url, price)
      VALUES (?, ?, ?, ?, ?)
    `).bind(roomId, user.id, content.trim(), photo_url || null, price || null).run();

    // Send push notifications to all subscribed users
    const subscriptions = await db.prepare(`
      SELECT DISTINCT ps.*
      FROM push_subscriptions ps
      WHERE ps.user_id != ?
    `).bind(user.id).all();

    if (subscriptions.results && subscriptions.results.length > 0) {
      const room = await db.prepare("SELECT name, room_type FROM chat_rooms WHERE id = ?").bind(roomId).first() as any;
      const roomName = room?.name || 'Comunidad';
      
      const payload = JSON.stringify({
        title: `💬 Nuevo mensaje en ${roomName}`,
        body: content.length > 100 ? content.substring(0, 100) + '...' : content,
        tag: `chat-${roomId}-${result.meta.last_row_id}`,
        url: '/home?tab=community'
      });

      for (const sub of subscriptions.results as any[]) {
        try {
          const pushSubscription = {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth
            }
          };
          await sendPushNotification(pushSubscription, payload);
        } catch (error: any) {
          console.error('[PUSH] Error sending chat notification:', error);
        }
      }
    }

    return c.json({ success: true, message_id: result.meta.last_row_id });
  } catch (error) {
    console.error('[CHAT] Error sending message:', error);
    return c.json({ error: "Error al enviar el mensaje" }, 500);
  }
});

// Upload photo for chat message
app.post("/api/chat/upload-photo", authMiddleware, async (c) => {
  try {
    const mochaUser = c.get("user");
    if (!mochaUser) {
      return c.json({ error: "No autenticado" }, 401);
    }

    const body = await c.req.json();
    const { photo, filename, mimeType } = body;

    if (!photo || !filename) {
      return c.json({ error: "Foto y nombre de archivo requeridos" }, 400);
    }

    // Parse base64 data
    const base64Data = photo.split(',')[1];
    const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

    // Generate unique filename
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(7);
    const ext = filename.split('.').pop() || 'jpg';
    const key = `chat-photos/${timestamp}-${randomStr}.${ext}`;

    // Upload to R2
    await c.env.R2_BUCKET.put(key, binaryData, {
      httpMetadata: {
        contentType: mimeType || 'image/jpeg',
      },
    });

    const photoUrl = `/api/photos/${key}`;

    return c.json({ photo_url: photoUrl });
  } catch (error) {
    console.error('[CHAT] Error uploading photo:', error);
    return c.json({ error: "Error al subir la foto" }, 500);
  }
});

// Delete a message
app.delete("/api/chat/rooms/:roomId/messages/:messageId", authMiddleware, async (c) => {
  try {
    const mochaUser = c.get("user");
    if (!mochaUser) {
      return c.json({ error: "No autenticado" }, 401);
    }
    const db = c.env.DB;
    const messageId = c.req.param("messageId");

    // Get user from database
    const user = await db.prepare("SELECT id, is_admin FROM users WHERE mocha_user_id = ?").bind(mochaUser.id).first() as any;
    
    if (!user) {
      return c.json({ error: "Usuario no encontrado" }, 404);
    }

    // Get message to check ownership
    const message = await db.prepare("SELECT user_id FROM chat_messages WHERE id = ?").bind(messageId).first() as any;
    
    if (!message) {
      return c.json({ error: "Mensaje no encontrado" }, 404);
    }

    // Only message owner or admin can delete
    if (message.user_id !== user.id && user.is_admin !== 1) {
      return c.json({ error: "No tienes permiso para eliminar este mensaje" }, 403);
    }

    // Soft delete
    await db.prepare("UPDATE chat_messages SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(messageId).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('[CHAT] Error deleting message:', error);
    return c.json({ error: "Error al eliminar el mensaje" }, 500);
  }
});

export default app;
