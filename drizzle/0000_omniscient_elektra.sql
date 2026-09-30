CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`object_key` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`content_type` text NOT NULL,
	`size` integer NOT NULL,
	`status` text DEFAULT 'uploading' NOT NULL,
	`upload_id` text,
	`parts` text DEFAULT '{}' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_assets_object_key` ON `assets` (`object_key`);--> statement-breakpoint
CREATE INDEX `idx_assets_owner_status` ON `assets` (`owner_id`,`status`);--> statement-breakpoint
CREATE TABLE `episodes` (
	`id` text PRIMARY KEY NOT NULL,
	`title_id` text NOT NULL,
	`season` integer NOT NULL,
	`number` integer NOT NULL,
	`title` text NOT NULL,
	`duration` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`video_asset` text,
	`video_url` text,
	`subtitle_asset` text,
	`subtitle_language` text DEFAULT 'en' NOT NULL,
	FOREIGN KEY (`title_id`) REFERENCES `titles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`video_asset`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subtitle_asset`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_episodes_title_season_number` ON `episodes` (`title_id`,`season`,`number`);--> statement-breakpoint
CREATE TABLE `library_items` (
	`user_id` text NOT NULL,
	`title_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `title_id`)
);
--> statement-breakpoint
CREATE TABLE `watch_progress` (
	`user_id` text NOT NULL,
	`title_id` text NOT NULL,
	`episode_id` text DEFAULT '' NOT NULL,
	`position` integer NOT NULL,
	`duration` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `title_id`, `episode_id`)
);
--> statement-breakpoint
CREATE INDEX `idx_progress_user_updated` ON `watch_progress` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `titles` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`type` text NOT NULL,
	`year` integer NOT NULL,
	`duration` text NOT NULL,
	`description` text NOT NULL,
	`genres` text NOT NULL,
	`language` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`poster_asset` text,
	`poster_url` text,
	`video_asset` text,
	`video_url` text,
	`subtitle_asset` text,
	`subtitle_language` text DEFAULT 'en' NOT NULL,
	`creator` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`poster_asset`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`video_asset`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subtitle_asset`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_titles_status_updated` ON `titles` (`status`,`updated_at`);