CREATE TABLE `catalog_backups` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`object_key` text NOT NULL,
	`filename` text NOT NULL,
	`status` text DEFAULT 'creating' NOT NULL,
	`size` integer DEFAULT 0 NOT NULL,
	`sha256` text DEFAULT '' NOT NULL,
	`title_count` integer DEFAULT 0 NOT NULL,
	`episode_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_catalog_backups_object_key` ON `catalog_backups` (`object_key`);--> statement-breakpoint
CREATE INDEX `idx_catalog_backups_owner_created` ON `catalog_backups` (`owner_id`,`created_at`);
--> statement-breakpoint
PRAGMA optimize;
