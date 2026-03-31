
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mocha_user_id TEXT NOT NULL UNIQUE,
  tipo_plan TEXT NOT NULL DEFAULT 'Básico',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_mocha_user_id ON users(mocha_user_id);

ALTER TABLE rabbits ADD COLUMN user_id INTEGER;
CREATE INDEX idx_rabbits_user_id ON rabbits(user_id);
