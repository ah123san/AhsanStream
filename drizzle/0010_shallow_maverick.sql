CREATE TABLE `client_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`label` text NOT NULL,
	`challenge` text NOT NULL,
	`code_hash` text DEFAULT '' NOT NULL,
	`token_hash` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`activated_at` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer DEFAULT 0 NOT NULL,
	`last_seen_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_client_sessions_user_created` ON `client_sessions` (`user_id`,`created_at`);