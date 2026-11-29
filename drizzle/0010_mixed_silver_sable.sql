CREATE TABLE `student_notifications` (
	`id` varchar(36) NOT NULL,
	`child_id` varchar(36) NOT NULL,
	`type` varchar(40) NOT NULL,
	`title` varchar(150) NOT NULL,
	`body` text,
	`read` boolean NOT NULL DEFAULT false,
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `student_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `student_notifications` ADD CONSTRAINT `student_notifications_child_id_children_id_fk` FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
CREATE INDEX `student_notifications_child_id_idx` ON `student_notifications` (`child_id`);
