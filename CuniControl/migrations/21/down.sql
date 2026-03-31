
ALTER TABLE users DROP COLUMN is_admin;
DROP INDEX idx_marketplace_comments_post_id;
DROP TABLE marketplace_comments;
DROP INDEX idx_marketplace_posts_created_at;
DROP INDEX idx_marketplace_posts_user_id;
DROP TABLE marketplace_posts;
