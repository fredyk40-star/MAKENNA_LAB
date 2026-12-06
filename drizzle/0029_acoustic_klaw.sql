CREATE TABLE `parent_digest_sends` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`week_start` date NOT NULL,
	`delivered` boolean NOT NULL DEFAULT false,
	`transport` varchar(20),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `parent_digest_sends_id` PRIMARY KEY(`id`),
	CONSTRAINT `parent_digest_sends_user_week_unique` UNIQUE(`user_id`,`week_start`)
);
--> statement-breakpoint
CREATE TABLE `class_quiz_assignments` (
	`id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`quiz_id` varchar(36) NOT NULL,
	`assigned_by` varchar(36) NOT NULL,
	`note` varchar(200),
	`due_at` date,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `class_quiz_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `class_quiz_assignments_class_quiz_unique` UNIQUE(`class_id`,`quiz_id`)
);
--> statement-breakpoint
ALTER TABLE `parent_digest_sends` ADD CONSTRAINT `parent_digest_sends_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `class_quiz_assignments` ADD CONSTRAINT `class_quiz_assignments_class_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `class_quiz_assignments` ADD CONSTRAINT `class_quiz_assignments_quiz_fk` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `class_quiz_assignments` ADD CONSTRAINT `class_quiz_assignments_teacher_fk` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `class_quiz_assignments_class_idx` ON `class_quiz_assignments` (`class_id`);