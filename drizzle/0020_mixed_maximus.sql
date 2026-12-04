CREATE TABLE `push_outbox` (
	`id` varchar(36) NOT NULL,
	`endpoint` varchar(512) NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`payload` json NOT NULL,
	`event_type` varchar(40),
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`attempts` int NOT NULL DEFAULT 0,
	`last_error` text,
	`next_attempt_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `push_outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `notification_preferences` ADD `parent_locked` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `push_outbox_status_next_idx` ON `push_outbox` (`status`,`next_attempt_at`);--> statement-breakpoint
CREATE INDEX `push_outbox_event_type_idx` ON `push_outbox` (`event_type`);