
CREATE TABLE rabbits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  ear_tag TEXT NOT NULL UNIQUE,
  sex TEXT NOT NULL,
  breed TEXT NOT NULL,
  birth_date DATE NOT NULL,
  weight REAL,
  color TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rabbits_ear_tag ON rabbits(ear_tag);
CREATE INDEX idx_rabbits_sex ON rabbits(sex);
CREATE INDEX idx_rabbits_status ON rabbits(status);
