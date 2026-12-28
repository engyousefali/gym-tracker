ALTER TABLE `exercises` ADD `kind` text DEFAULT 'reps' NOT NULL;--> statement-breakpoint
ALTER TABLE `sets` ADD `duration_seconds` integer;