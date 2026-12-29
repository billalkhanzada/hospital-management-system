-- Removes Stripe, Twilio and video visits. Staff send WhatsApp messages by hand.
UPDATE `payments` SET `method` = 'CARD' WHERE `method` = 'ONLINE';
UPDATE `credit_entries` SET `method` = 'CARD' WHERE `method` = 'ONLINE';
UPDATE `patients` SET `messageChannel` = 'WHATSAPP' WHERE `messageChannel` = 'SMS';
UPDATE `messages` SET `channel` = 'WHATSAPP' WHERE `channel` = 'SMS';

-- DropForeignKey
ALTER TABLE `assistant_messages` DROP FOREIGN KEY `assistant_messages_organizationId_fkey`;

-- DropForeignKey
ALTER TABLE `connections` DROP FOREIGN KEY `connections_organizationId_fkey`;

-- DropForeignKey
ALTER TABLE `online_checkouts` DROP FOREIGN KEY `online_checkouts_invoiceId_fkey`;

-- DropForeignKey
ALTER TABLE `online_checkouts` DROP FOREIGN KEY `online_checkouts_organizationId_fkey`;

-- DropIndex
DROP INDEX `organizations_stripeCustomerId_key` ON `organizations`;

-- DropIndex
DROP INDEX `organizations_stripeSubscriptionId_key` ON `organizations`;

-- AlterTable
ALTER TABLE `appointments` DROP COLUMN `mode`,
    DROP COLUMN `videoRoom`;

-- AlterTable
ALTER TABLE `credit_entries` MODIFY `method` ENUM('CASH', 'CARD', 'BANK_TRANSFER', 'INSURANCE', 'OTHER', 'WALLET', 'ADVANCE') NULL;

-- AlterTable
ALTER TABLE `messages` ADD COLUMN `appointmentId` CHAR(36) NULL,
    MODIFY `channel` ENUM('WHATSAPP', 'EMAIL', 'NONE') NOT NULL,
    MODIFY `status` ENUM('TO_SEND', 'QUEUED', 'SENT', 'FAILED', 'SKIPPED') NOT NULL DEFAULT 'QUEUED';

-- AlterTable
ALTER TABLE `organizations` DROP COLUMN `assistantOn`,
    DROP COLUMN `stripeCustomerId`,
    DROP COLUMN `stripeSubscriptionId`,
    DROP COLUMN `videoBaseUrl`,
    ADD COLUMN `phoneCode` VARCHAR(3) NOT NULL DEFAULT '92';

-- AlterTable
ALTER TABLE `patients` MODIFY `messageChannel` ENUM('WHATSAPP', 'EMAIL', 'NONE') NOT NULL DEFAULT 'EMAIL';

-- AlterTable
ALTER TABLE `payments` MODIFY `method` ENUM('CASH', 'CARD', 'BANK_TRANSFER', 'INSURANCE', 'OTHER', 'WALLET', 'ADVANCE') NOT NULL;

-- AlterTable
ALTER TABLE `plans` DROP COLUMN `stripePriceId`;

-- DropTable
DROP TABLE `assistant_messages`;

-- DropTable
DROP TABLE `connections`;

-- DropTable
DROP TABLE `online_checkouts`;

-- CreateIndex
CREATE INDEX `messages_appointmentId_idx` ON `messages`(`appointmentId`);

