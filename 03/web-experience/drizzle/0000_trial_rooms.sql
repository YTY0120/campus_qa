CREATE TABLE `trial_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`n` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `trial_limits_until` ON `trial_limits` (`until`);--> statement-breakpoint
CREATE TABLE `trial_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`student_hash` text NOT NULL,
	`staff_hash` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `trial_rooms_expires` ON `trial_rooms` (`expires`);--> statement-breakpoint
CREATE TABLE `trial_tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`room` text NOT NULL,
	`owner` text NOT NULL,
	`rev` integer NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`room`) REFERENCES `trial_rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `trial_tickets_room_owner` ON `trial_tickets` (`room`,`owner`);