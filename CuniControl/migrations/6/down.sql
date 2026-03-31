
DROP INDEX idx_rabbits_user_id;
ALTER TABLE rabbits DROP COLUMN user_id;
DROP INDEX idx_users_mocha_user_id;
DROP TABLE users;
