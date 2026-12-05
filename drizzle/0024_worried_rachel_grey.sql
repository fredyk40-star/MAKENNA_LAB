ALTER TABLE `student_notifications` ADD `subject_id` varchar(36);--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `content_id` varchar(36);--> statement-breakpoint
ALTER TABLE `student_notifications` ADD `content_kind` varchar(20);--> statement-breakpoint
CREATE INDEX `student_notifications_child_subject_read_idx` ON `student_notifications` (`child_id`,`subject_id`,`read`);--> statement-breakpoint
CREATE INDEX `student_notifications_child_content_read_idx` ON `student_notifications` (`child_id`,`content_kind`,`content_id`,`read`);