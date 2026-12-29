-- Each person's own display and sound choices.
ALTER TABLE `users` ADD COLUMN `preferences` JSON NULL;
