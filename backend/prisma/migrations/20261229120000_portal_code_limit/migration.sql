-- AlterTable
ALTER TABLE `patient_accounts` ADD COLUMN `codesSent` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `codesSince` DATETIME(3) NULL;
