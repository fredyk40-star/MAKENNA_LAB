CREATE TABLE `child_daily_learning_assignments` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`activity_id` varchar(36) NOT NULL,
	`assigned_date` varchar(10) NOT NULL,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `child_daily_learning_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `child_daily_learning_date_unique` UNIQUE(`child_id`,`assigned_date`)
);
--> statement-breakpoint
CREATE TABLE `daily_learning_activities` (
	`id` varchar(36) NOT NULL,
	`code` varchar(80) NOT NULL,
	`world` varchar(40) NOT NULL,
	`title` varchar(150) NOT NULL,
	`description` text NOT NULL,
	`href` varchar(500) NOT NULL,
	`min_age` int NOT NULL DEFAULT 5,
	`max_age` int NOT NULL DEFAULT 15,
	`source` varchar(20) NOT NULL DEFAULT 'curated',
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `daily_learning_activities_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_learning_activities_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `child_daily_learning_assignments` ADD CONSTRAINT `child_daily_learning_assignments_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `child_daily_learning_assignments` ADD CONSTRAINT `child_daily_learning_assignments_activity_id_daily_learning_activities_id_fk` FOREIGN KEY (`activity_id`) REFERENCES `daily_learning_activities`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `child_daily_learning_activity_idx` ON `child_daily_learning_assignments` (`child_id`,`activity_id`);--> statement-breakpoint
CREATE INDEX `daily_learning_activities_world_active_idx` ON `daily_learning_activities` (`world`,`is_active`);