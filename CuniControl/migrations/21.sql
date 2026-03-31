
CREATE TABLE marketplace_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  rabbit_id INTEGER,
  title TEXT NOT NULL,
  description TEXT,
  post_type TEXT NOT NULL,
  price REAL,
  photo_url TEXT,
  is_blocked BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_marketplace_posts_user_id ON marketplace_posts(user_id);
CREATE INDEX idx_marketplace_posts_created_at ON marketplace_posts(created_at DESC);

CREATE TABLE marketplace_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_marketplace_comments_post_id ON marketplace_comments(post_id);

ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT 0;
