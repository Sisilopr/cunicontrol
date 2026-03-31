
ALTER TABLE rabbits ADD COLUMN left_ear_tattoo TEXT;
ALTER TABLE rabbits ADD COLUMN right_ear_tattoo TEXT;

CREATE INDEX idx_rabbits_left_ear_tattoo ON rabbits(left_ear_tattoo);
