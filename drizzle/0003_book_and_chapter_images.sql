ALTER TABLE books ADD COLUMN cover_blob_key TEXT;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN cover_prompt TEXT;
--> statement-breakpoint
ALTER TABLE chapters ADD COLUMN image_blob_key TEXT;
--> statement-breakpoint
ALTER TABLE chapters ADD COLUMN image_prompt TEXT;
