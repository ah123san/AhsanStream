CREATE TABLE `catalog_recoveries` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`filename` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`applied_at` integer DEFAULT 0 NOT NULL,
	`apply_token` text DEFAULT '' NOT NULL,
	`result` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_catalog_recoveries_owner_expires` ON `catalog_recoveries` (`owner_id`,`expires_at`);
--> statement-breakpoint
PRAGMA optimize;
