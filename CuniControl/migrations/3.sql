
CREATE TABLE litters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  breeding_id INTEGER NOT NULL,
  birth_date DATE NOT NULL,
  total_kits INTEGER NOT NULL,
  alive_kits INTEGER NOT NULL,
  dead_kits INTEGER NOT NULL DEFAULT 0,
  weaning_date DATE,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_litters_breeding_id ON litters(breeding_id);
CREATE INDEX idx_litters_birth_date ON litters(birth_date);
