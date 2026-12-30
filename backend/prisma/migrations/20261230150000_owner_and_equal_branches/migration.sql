-- Details a clinic is known by, and the product owner's own organization.
ALTER TABLE `organizations`
  ADD COLUMN `isPlatform` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `whatsapp` VARCHAR(30) NULL,
  ADD COLUMN `city` VARCHAR(80) NULL,
  ADD COLUMN `website` VARCHAR(255) NULL,
  ADD COLUMN `licenseNumber` VARCHAR(60) NULL;

ALTER TABLE `locations` ADD COLUMN `whatsapp` VARCHAR(30) NULL;

-- A first password from an email works until this time and must then be replaced.
ALTER TABLE `users`
  ADD COLUMN `mustChangePassword` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `firstPasswordUntil` DATETIME(3) NULL;
