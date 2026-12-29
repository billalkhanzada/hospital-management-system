
-- AlterTable
ALTER TABLE `appointments` ADD COLUMN `confirmedAt` DATETIME(3) NULL,
    ADD COLUMN `moveAskedAt` DATETIME(3) NULL,
    ADD COLUMN `moveNote` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `form_templates` ADD COLUMN `translations` JSON NULL;

-- AlterTable
ALTER TABLE `integrations` ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `scannedAt` DATETIME(3) NULL,
    ADD COLUMN `secret` VARCHAR(600) NULL;

-- AlterTable
ALTER TABLE `organizations` ADD COLUMN `labels` JSON NULL,
    ADD COLUMN `privateMessages` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `staffNeedTwoStep` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `patient_documents` ADD COLUMN `details` JSON NULL,
    ADD COLUMN `importKey` CHAR(64) NULL;

-- AlterTable
ALTER TABLE `patient_forms` ADD COLUMN `translations` JSON NULL;

-- CreateTable
CREATE TABLE `sync_items` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `integrationId` CHAR(36) NOT NULL,
    `resourceType` VARCHAR(30) NOT NULL,
    `resourceId` CHAR(36) NOT NULL,
    `status` ENUM('WAITING', 'SENT', 'FAILED') NOT NULL DEFAULT 'WAITING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `nextTryAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `error` VARCHAR(255) NULL,
    `sentHash` CHAR(64) NULL,
    `sentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `sync_items_status_nextTryAt_idx`(`status`, `nextTryAt`),
    UNIQUE INDEX `sync_items_integrationId_resourceType_resourceId_key`(`integrationId`, `resourceType`, `resourceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `patient_documents_importKey_key` ON `patient_documents`(`importKey`);

-- AddForeignKey
ALTER TABLE `sync_items` ADD CONSTRAINT `sync_items_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_items` ADD CONSTRAINT `sync_items_integrationId_fkey` FOREIGN KEY (`integrationId`) REFERENCES `integrations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

