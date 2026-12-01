CREATE TABLE `child_account_requests` (
	`id` varchar(36) NOT NULL,
	`parent_id` varchar(36) NOT NULL,
	`full_name` varchar(120) NOT NULL,
	`gender` varchar(20) NOT NULL,
	`age_years` int NOT NULL,
	`class_id` varchar(36),
	`class_name` varchar(150) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`review_note` text,
	`child_id` varchar(36),
	`child_username` varchar(40),
	`pin_ciphertext` text,
	`pin_viewed_at` timestamp,
	`reviewed_by` varchar(36),
	`reviewed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_account_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `child_rewards` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`reward_key` varchar(60) NOT NULL,
	`earned_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_rewards_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_reward_unique` UNIQUE(`child_id`,`reward_key`)
);
--> statement-breakpoint
CREATE TABLE `learning_progress` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`letter_id` varchar(36) NOT NULL,
	`completed_flags` int NOT NULL DEFAULT 0,
	`points_earned` int NOT NULL DEFAULT 0,
	`last_activity_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_progress_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `letter_examples` (
	`id` varchar(36) NOT NULL,
	`letter_id` varchar(36) NOT NULL,
	`word` varchar(60) NOT NULL,
	`description` text,
	`image_url` varchar(255),
	`audio_url` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `letter_examples_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `letters` (
	`id` varchar(36) NOT NULL,
	`uppercase` varchar(1) NOT NULL,
	`lowercase` varchar(1) NOT NULL,
	`name` varchar(60) NOT NULL,
	`ipa` varchar(30) NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `letters_id` PRIMARY KEY(`id`),
	CONSTRAINT `letters_code_unique` UNIQUE(`uppercase`,`lowercase`)
);
--> statement-breakpoint
CREATE TABLE `number_activity_progress` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`activity_key` varchar(80) NOT NULL,
	`completion_count` int NOT NULL DEFAULT 0,
	`total_points` int NOT NULL DEFAULT 0,
	`best_score` int NOT NULL DEFAULT 0,
	`last_activity_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `number_activity_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `number_activity_child_key_unique` UNIQUE(`child_id`,`activity_key`)
);
--> statement-breakpoint
ALTER TABLE `child_account_requests` ADD CONSTRAINT `car_parent_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `parent_profiles`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_account_requests` ADD CONSTRAINT `car_class_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_account_requests` ADD CONSTRAINT `car_child_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_account_requests` ADD CONSTRAINT `car_reviewed_by_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_rewards` ADD CONSTRAINT `child_rewards_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `learning_progress` ADD CONSTRAINT `learning_progress_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `learning_progress` ADD CONSTRAINT `learning_progress_letter_id_letters_id_fk` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `letter_examples` ADD CONSTRAINT `letter_examples_letter_id_letters_id_fk` FOREIGN KEY (`letter_id`) REFERENCES `letters`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `number_activity_progress` ADD CONSTRAINT `number_activity_progress_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `car_parent_status_idx` ON `child_account_requests` (`parent_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `car_status_created_idx` ON `child_account_requests` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `cr_child_idx` ON `child_rewards` (`child_id`);--> statement-breakpoint
CREATE INDEX `lp_child_letter_idx` ON `learning_progress` (`child_id`,`letter_id`);--> statement-breakpoint
CREATE INDEX `letter_examples_letter_idx` ON `letter_examples` (`letter_id`);--> statement-breakpoint
CREATE INDEX `letters_sort_idx` ON `letters` (`sort_order`);--> statement-breakpoint
CREATE INDEX `number_activity_child_idx` ON `number_activity_progress` (`child_id`);