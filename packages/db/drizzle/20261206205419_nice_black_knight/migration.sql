CREATE TABLE `media` (
	`id` text PRIMARY KEY,
	`key` text NOT NULL UNIQUE,
	`filename` text NOT NULL,
	`content_type` text NOT NULL,
	`size` integer NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`alt` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()),
	`created_by` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()),
	`updated_by` text NOT NULL
);
