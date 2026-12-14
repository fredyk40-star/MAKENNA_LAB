ALTER TABLE `notifications` ADD `sender_name` varchar(80);--> statement-breakpoint
ALTER TABLE `notifications` ADD `attachments` json;--> statement-breakpoint
ALTER TABLE `notifications` ADD `action_label` varchar(40);--> statement-breakpoint
ALTER TABLE `notifications` ADD `action_url` varchar(2048);--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `sender_name` varchar(80);--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `attachments` json;--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `action_label` varchar(40);--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `action_url` varchar(2048);