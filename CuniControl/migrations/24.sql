
-- Create chat rooms table
CREATE TABLE chat_rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  room_type TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create chat messages table
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  photo_url TEXT,
  price REAL,
  is_deleted BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Insert default rooms
INSERT INTO chat_rooms (id, name, room_type, description) VALUES 
  (1, 'Ventas', 'sales', 'Publica conejos en venta, intercambios y oportunidades de negocio'),
  (2, 'Chat Libre', 'general', 'Comparte experiencias, consejos y conversaciones generales sobre cunicultura');
