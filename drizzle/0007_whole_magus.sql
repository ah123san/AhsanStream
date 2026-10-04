CREATE TABLE `billing_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`environment` text NOT NULL,
	`event_id` text NOT NULL,
	`order_id` text NOT NULL,
	`kind` text NOT NULL,
	`fingerprint` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`received_at` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `billing_orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_billing_event_provider` ON `billing_events` (`provider`,`environment`,`event_id`);--> statement-breakpoint
CREATE INDEX `idx_billing_event_order` ON `billing_events` (`order_id`,`received_at`);--> statement-breakpoint
CREATE TABLE `billing_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`provider` text NOT NULL,
	`environment` text NOT NULL,
	`provider_reference` text,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`paid_at` integer DEFAULT 0 NOT NULL,
	`period_start` integer DEFAULT 0 NOT NULL,
	`period_end` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_billing_order_request` ON `billing_orders` (`user_id`,`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_billing_provider_reference` ON `billing_orders` (`provider`,`environment`,`provider_reference`);--> statement-breakpoint
CREATE INDEX `idx_billing_order_user_created` ON `billing_orders` (`user_id`,`environment`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_billing_order_user_period` ON `billing_orders` (`user_id`,`environment`,`status`,`period_end`);