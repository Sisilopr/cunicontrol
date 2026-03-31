
CREATE TABLE breedings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  male_id INTEGER NOT NULL,
  female_id INTEGER NOT NULL,
  breeding_date DATE NOT NULL,
  expected_birth_date DATE,
  actual_birth_date DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_breedings_male_id ON breedings(male_id);
CREATE INDEX idx_breedings_female_id ON breedings(female_id);
CREATE INDEX idx_breedings_status ON breedings(status);
