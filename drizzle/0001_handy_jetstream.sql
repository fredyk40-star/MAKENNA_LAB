CREATE TABLE `child_credentials` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`username` varchar(40) NOT NULL,
	`pin_hash` varchar(255) NOT NULL,
	`pin_updated_at` timestamp NOT NULL DEFAULT (now()),
	`failed_pin_attempts` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`ai_tutor_enabled` boolean NOT NULL DEFAULT false,
	`lessons_enabled` boolean NOT NULL DEFAULT true,
	`quizzes_enabled` boolean NOT NULL DEFAULT true,
	`games_enabled` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_credentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_credentials_child_id_unique` UNIQUE(`child_id`),
	CONSTRAINT `child_credentials_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
ALTER TABLE `children` ADD `date_of_birth` date NOT NULL;--> statement-breakpoint
ALTER TABLE `children` ADD `age_group_code` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `children` ADD `school_class` varchar(80) NOT NULL;--> statement-breakpoint
ALTER TABLE `children` ADD `learning_interests` text;--> statement-breakpoint
ALTER TABLE `children` ADD `avatar_id` varchar(30) DEFAULT 'emerald' NOT NULL;--> statement-breakpoint
ALTER TABLE `child_credentials` ADD CONSTRAINT `child_credentials_child_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `child_credentials_username_idx` ON `child_credentials` (`username`);