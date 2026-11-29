CREATE TABLE `client_events` (
	`id` varchar(36) NOT NULL,
	`kind` varchar(40) NOT NULL,
	`level` varchar(20) NOT NULL DEFAULT 'error',
	`message` varchar(500),
	`source` varchar(500),
	`page_url` varchar(500),
	`user_agent` varchar(300),
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `client_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `class_assignments` (
	`id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`lesson_id` varchar(36) NOT NULL,
	`assigned_by` varchar(36) NOT NULL,
	`note` varchar(200),
	`due_at` date,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `class_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `class_assignments_class_lesson_unique` UNIQUE(`class_id`,`lesson_id`)
);
--> statement-breakpoint
CREATE TABLE `teacher_class_links` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_class_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `teacher_class_links_user_class_unique` UNIQUE(`user_id`,`class_id`)
);
--> statement-breakpoint
ALTER TABLE `children` ADD `class_id` varchar(36);--> statement-breakpoint
ALTER TABLE `lessons` ADD `translations` json;--> statement-breakpoint
ALTER TABLE `class_assignments` ADD CONSTRAINT `class_assignments_class_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `class_assignments` ADD CONSTRAINT `class_assignments_lesson_fk` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `class_assignments` ADD CONSTRAINT `class_assignments_teacher_fk` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `teacher_class_links` ADD CONSTRAINT `teacher_class_links_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `teacher_class_links` ADD CONSTRAINT `teacher_class_links_class_id_classes_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `client_events_kind_created_idx` ON `client_events` (`kind`,`created_at`);--> statement-breakpoint
CREATE INDEX `client_events_created_idx` ON `client_events` (`created_at`);--> statement-breakpoint
CREATE INDEX `class_assignments_class_idx` ON `class_assignments` (`class_id`);--> statement-breakpoint
CREATE INDEX `teacher_class_links_class_idx` ON `teacher_class_links` (`class_id`);--> statement-breakpoint
ALTER TABLE `children` ADD CONSTRAINT `children_class_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `children_class_id_idx` ON `children` (`class_id`);