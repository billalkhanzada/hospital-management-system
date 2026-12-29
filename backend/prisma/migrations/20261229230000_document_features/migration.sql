-- Moves the first version to the agreed feature list. It removes the old invoice, payment, service and prescription tables with their rows.
-- Make a backup first if a database of the first version holds data you need.

-- DropForeignKey
ALTER TABLE `invoice_items` DROP FOREIGN KEY `invoice_items_invoiceId_fkey`;

-- DropForeignKey
ALTER TABLE `invoice_items` DROP FOREIGN KEY `invoice_items_serviceId_fkey`;

-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_appointmentId_fkey`;

-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_encounterId_fkey`;

-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_organizationId_fkey`;

-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_patientId_fkey`;

-- DropForeignKey
ALTER TABLE `payments` DROP FOREIGN KEY `payments_invoiceId_fkey`;

-- DropForeignKey
ALTER TABLE `payments` DROP FOREIGN KEY `payments_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `payments` DROP FOREIGN KEY `payments_organizationId_fkey`;

-- DropForeignKey
ALTER TABLE `prescription_items` DROP FOREIGN KEY `prescription_items_prescriptionId_fkey`;

-- DropForeignKey
ALTER TABLE `prescriptions` DROP FOREIGN KEY `prescriptions_doctorId_fkey`;

-- DropForeignKey
ALTER TABLE `prescriptions` DROP FOREIGN KEY `prescriptions_encounterId_fkey`;

-- DropForeignKey
ALTER TABLE `prescriptions` DROP FOREIGN KEY `prescriptions_patientId_fkey`;

-- DropForeignKey
ALTER TABLE `service_items` DROP FOREIGN KEY `service_items_organizationId_fkey`;

-- AlterTable
ALTER TABLE `appointments` ADD COLUMN `confirmedAt` DATETIME(3) NULL,
    ADD COLUMN `moveAskedAt` DATETIME(3) NULL,
    ADD COLUMN `moveNote` VARCHAR(255) NULL,
    ADD COLUMN `roomId` CHAR(36) NULL,
    ADD COLUMN `seriesId` CHAR(36) NULL,
    ADD COLUMN `source` ENUM('STAFF', 'ONLINE', 'PORTAL') NOT NULL DEFAULT 'STAFF',
    ADD COLUMN `steps` JSON NULL,
    ADD COLUMN `visitTypeId` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `doctors` DROP COLUMN `consultationFee`,
    ADD COLUMN `acceptsOnline` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `encounters` ADD COLUMN `importKey` VARCHAR(120) NULL;

-- AlterTable
ALTER TABLE `integrations` ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `scannedAt` DATETIME(3) NULL,
    ADD COLUMN `secret` VARCHAR(600) NULL;

-- AlterTable
ALTER TABLE `notifications` MODIFY `type` ENUM('APPOINTMENT', 'FOLLOW_UP', 'TASK', 'BILLING', 'SYSTEM', 'MESSAGE') NOT NULL;

-- AlterTable
ALTER TABLE `organizations` DROP COLUMN `currency`,
    DROP COLUMN `paymentNotificationsOn`,
    DROP COLUMN `taxRate`,
    ADD COLUMN `about` TEXT NULL,
    ADD COLUMN `bookingNotice` VARCHAR(500) NULL,
    ADD COLUMN `emailSender` VARCHAR(80) NULL,
    ADD COLUMN `labels` JSON NULL,
    ADD COLUMN `logoStoredName` VARCHAR(80) NULL,
    ADD COLUMN `modulesOff` JSON NULL,
    ADD COLUMN `onlineBookingOn` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `phoneCode` VARCHAR(3) NOT NULL DEFAULT '1',
    ADD COLUMN `privateMessages` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `replyTo` VARCHAR(190) NULL,
    ADD COLUMN `staffNeedTwoStep` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `status` ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE `patient_documents` ADD COLUMN `bodyArea` VARCHAR(80) NULL,
    ADD COLUMN `category` ENUM('DOCUMENT', 'PHOTO', 'XRAY', 'INSURANCE_CARD', 'IDENTITY', 'REFERRAL', 'RESULT') NOT NULL DEFAULT 'DOCUMENT',
    ADD COLUMN `details` JSON NULL,
    ADD COLUMN `importKey` CHAR(64) NULL,
    ADD COLUMN `patientFormId` CHAR(36) NULL,
    ADD COLUMN `takenOn` DATE NULL;

-- AlterTable
ALTER TABLE `patients` ADD COLUMN `externalId` VARCHAR(60) NULL,
    ADD COLUMN `guardianName` VARCHAR(120) NULL,
    ADD COLUMN `guardianPhone` VARCHAR(30) NULL,
    ADD COLUMN `guardianRelation` VARCHAR(60) NULL,
    ADD COLUMN `isRestricted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `messageChannel` ENUM('WHATSAPP', 'EMAIL', 'NONE') NOT NULL DEFAULT 'EMAIL',
    ADD COLUMN `separateFrom` JSON NULL;

-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `appointmentId` CHAR(36) NULL,
    ADD COLUMN `encounterId` CHAR(36) NULL,
    ADD COLUMN `issueKey` VARCHAR(40) NULL,
    ADD COLUMN `roleId` CHAR(36) NULL,
    ADD COLUMN `stepIndex` INTEGER NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `isPlatformAdmin` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `recoveryCodes` JSON NULL,
    ADD COLUMN `totpEnabledAt` DATETIME(3) NULL,
    ADD COLUMN `totpLastStep` INTEGER NULL,
    ADD COLUMN `totpSecret` VARCHAR(255) NULL;

-- DropTable
DROP TABLE `invoice_items`;

-- DropTable
DROP TABLE `invoices`;

-- DropTable
DROP TABLE `payments`;

-- DropTable
DROP TABLE `prescription_items`;

-- DropTable
DROP TABLE `prescriptions`;

-- DropTable
DROP TABLE `service_items`;

-- CreateTable
CREATE TABLE `messages` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NULL,
    `channel` ENUM('WHATSAPP', 'EMAIL', 'NONE') NOT NULL,
    `kind` VARCHAR(30) NOT NULL,
    `appointmentId` CHAR(36) NULL,
    `recipient` VARCHAR(190) NOT NULL,
    `subject` VARCHAR(150) NOT NULL,
    `body` TEXT NOT NULL,
    `status` ENUM('TO_SEND', 'QUEUED', 'SENT', 'FAILED', 'SKIPPED') NOT NULL DEFAULT 'QUEUED',
    `error` VARCHAR(255) NULL,
    `sentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `messages_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    INDEX `messages_patientId_createdAt_idx`(`patientId`, `createdAt`),
    INDEX `messages_appointmentId_idx`(`appointmentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_links` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `kind` ENUM('APPOINTMENT', 'FORM') NOT NULL,
    `referenceId` CHAR(36) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `access_links_tokenHash_key`(`tokenHash`),
    INDEX `access_links_kind_referenceId_idx`(`kind`, `referenceId`),
    INDEX `access_links_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `waitlist_entries` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `locationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `doctorId` CHAR(36) NULL,
    `fromDate` DATE NOT NULL,
    `toDate` DATE NOT NULL,
    `note` VARCHAR(255) NULL,
    `status` ENUM('WAITING', 'OFFERED', 'BOOKED', 'CLOSED') NOT NULL DEFAULT 'WAITING',
    `offeredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `waitlist_entries_locationId_status_createdAt_idx`(`locationId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `note_templates` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `specialty` ENUM('GENERAL', 'DENTAL', 'DERMATOLOGY', 'PHYSIOTHERAPY') NULL,
    `symptoms` TEXT NULL,
    `notes` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `note_templates_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `insurers` (
    `needsAuthorization` BOOLEAN NOT NULL DEFAULT false,
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `insurers_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `insurance_policies` (
    `id` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `insurerId` CHAR(36) NOT NULL,
    `policyNumber` VARCHAR(60) NOT NULL,
    `coveragePercent` DECIMAL(5, 2) NOT NULL,
    `expiresOn` DATE NULL,

    UNIQUE INDEX `insurance_policies_patientId_insurerId_key`(`patientId`, `insurerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `form_templates` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `translations` JSON NULL,
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `kind` ENUM('INTAKE', 'CONSENT') NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `body` TEXT NULL,
    `fields` JSON NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `form_templates_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_forms` (
    `translations` JSON NULL,
    `templateVersion` INTEGER NOT NULL DEFAULT 1,
    `savedAt` DATETIME(3) NULL,
    `correctionNote` VARCHAR(500) NULL,
    `appointmentId` CHAR(36) NULL,
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `templateId` CHAR(36) NOT NULL,
    `kind` ENUM('INTAKE', 'CONSENT') NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `body` TEXT NULL,
    `fields` JSON NOT NULL,
    `status` ENUM('SENT', 'COMPLETED', 'CANCELLED', 'NEEDS_CORRECTION') NOT NULL DEFAULT 'SENT',
    `answers` JSON NULL,
    `signerName` VARCHAR(160) NULL,
    `signature` MEDIUMTEXT NULL,
    `signerIp` VARCHAR(64) NULL,
    `completedAt` DATETIME(3) NULL,
    `sentById` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `patient_forms_patientId_createdAt_idx`(`patientId`, `createdAt`),
    INDEX `patient_forms_organizationId_status_idx`(`organizationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_accounts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `contact` VARCHAR(190) NOT NULL,
    `codeHash` CHAR(64) NULL,
    `codeExpiresAt` DATETIME(3) NULL,
    `codeAttempts` INTEGER NOT NULL DEFAULT 0,
    `codesSent` INTEGER NOT NULL DEFAULT 0,
    `codesSince` DATETIME(3) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `patient_accounts_organizationId_contact_key`(`organizationId`, `contact`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_account_members` (
    `id` CHAR(36) NOT NULL,
    `accountId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,

    INDEX `patient_account_members_patientId_idx`(`patientId`),
    UNIQUE INDEX `patient_account_members_accountId_patientId_key`(`accountId`, `patientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_sessions` (
    `id` CHAR(36) NOT NULL,
    `accountId` CHAR(36) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `patient_sessions_tokenHash_key`(`tokenHash`),
    INDEX `patient_sessions_accountId_idx`(`accountId`),
    INDEX `patient_sessions_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_keys` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `prefix` VARCHAR(12) NOT NULL,
    `keyHash` CHAR(64) NOT NULL,
    `lastUsedAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `api_keys_keyHash_key`(`keyHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rooms` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `locationId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `rooms_locationId_name_key`(`locationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `visit_types` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `minutes` INTEGER NOT NULL,
    `needsRoom` BOOLEAN NOT NULL DEFAULT false,
    `needsAuthorization` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `visit_types_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `visit_type_steps` (
    `id` CHAR(36) NOT NULL,
    `visitTypeId` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `roleId` CHAR(36) NOT NULL,
    `dueMinutes` INTEGER NOT NULL DEFAULT 30,
    `completesOn` ENUM('MANUAL', 'NOTE_SIGNED') NOT NULL DEFAULT 'MANUAL',

    UNIQUE INDEX `visit_type_steps_visitTypeId_position_key`(`visitTypeId`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clinical_codes` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `kind` ENUM('DIAGNOSIS', 'PROCEDURE') NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `clinical_codes_organizationId_kind_code_key`(`organizationId`, `kind`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `encounter_procedures` (
    `id` CHAR(36) NOT NULL,
    `encounterId` CHAR(36) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `units` INTEGER NOT NULL DEFAULT 1,
    `createdById` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `encounter_procedures_encounterId_code_key`(`encounterId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `billing_reviews` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `locationId` CHAR(36) NOT NULL,
    `encounterId` CHAR(36) NOT NULL,
    `payer` ENUM('INSURANCE', 'SELF_PAY') NOT NULL DEFAULT 'INSURANCE',
    `status` ENUM('NEEDS_FIX', 'READY', 'ON_HOLD', 'EXPORTED') NOT NULL DEFAULT 'NEEDS_FIX',
    `issues` JSON NOT NULL,
    `holdReason` VARCHAR(255) NULL,
    `authorizationId` CHAR(36) NULL,
    `exportCount` INTEGER NOT NULL DEFAULT 0,
    `exportedAt` DATETIME(3) NULL,
    `changedAfterExport` BOOLEAN NOT NULL DEFAULT false,
    `checkedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `billing_reviews_encounterId_key`(`encounterId`),
    INDEX `billing_reviews_organizationId_status_idx`(`organizationId`, `status`),
    INDEX `billing_reviews_locationId_status_idx`(`locationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `billing_exports` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `createdById` CHAR(36) NOT NULL,
    `createdByName` VARCHAR(160) NOT NULL,
    `encounterIds` JSON NOT NULL,
    `visitCount` INTEGER NOT NULL,
    `repeatCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `billing_exports_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `authorizations` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `locationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `insurerId` CHAR(36) NULL,
    `service` VARCHAR(255) NOT NULL,
    `number` VARCHAR(60) NULL,
    `status` ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'DENIED') NOT NULL DEFAULT 'DRAFT',
    `visitsApproved` INTEGER NULL,
    `hoursApproved` DECIMAL(7, 2) NULL,
    `startsOn` DATE NULL,
    `endsOn` DATE NULL,
    `letter` TEXT NULL,
    `gaps` TEXT NULL,
    `isAiDraft` BOOLEAN NOT NULL DEFAULT false,
    `warnedAt` DATETIME(3) NULL,
    `createdById` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `authorizations_organizationId_status_endsOn_idx`(`organizationId`, `status`, `endsOn`),
    INDEX `authorizations_patientId_status_idx`(`patientId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `care_orders` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `locationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `encounterId` CHAR(36) NULL,
    `kind` ENUM('LAB', 'IMAGING', 'REFERRAL', 'OTHER') NOT NULL,
    `title` VARCHAR(190) NOT NULL,
    `sentTo` VARCHAR(190) NULL,
    `note` TEXT NULL,
    `status` ENUM('ORDERED', 'SENT', 'RESULT_RECEIVED', 'REVIEWED', 'CANCELLED') NOT NULL DEFAULT 'ORDERED',
    `dueOn` DATE NULL,
    `resultText` TEXT NULL,
    `documentId` CHAR(36) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `reviewedByName` VARCHAR(160) NULL,
    `createdById` CHAR(36) NOT NULL,
    `createdByName` VARCHAR(160) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `care_orders_documentId_key`(`documentId`),
    INDEX `care_orders_organizationId_status_dueOn_idx`(`organizationId`, `status`, `dueOn`),
    INDEX `care_orders_patientId_createdAt_idx`(`patientId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `emergency_accesses` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `userName` VARCHAR(160) NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `emergency_accesses_patientId_userId_expiresAt_idx`(`patientId`, `userId`, `expiresAt`),
    INDEX `emergency_accesses_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `secure_messages` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `patientId` CHAR(36) NOT NULL,
    `fromPatient` BOOLEAN NOT NULL,
    `authorId` CHAR(36) NULL,
    `authorName` VARCHAR(160) NOT NULL,
    `text` TEXT NOT NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `secure_messages_patientId_createdAt_idx`(`patientId`, `createdAt`),
    INDEX `secure_messages_organizationId_fromPatient_readAt_idx`(`organizationId`, `fromPatient`, `readAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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

-- CreateTable
CREATE TABLE `_DoctorToVisitType` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_DoctorToVisitType_AB_unique`(`A`, `B`),
    INDEX `_DoctorToVisitType_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_FormTemplateToVisitType` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_FormTemplateToVisitType_AB_unique`(`A`, `B`),
    INDEX `_FormTemplateToVisitType_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `appointments_roomId_startsAt_idx` ON `appointments`(`roomId`, `startsAt`);

-- CreateIndex
CREATE INDEX `appointments_seriesId_idx` ON `appointments`(`seriesId`);

-- CreateIndex
CREATE UNIQUE INDEX `encounters_organizationId_importKey_key` ON `encounters`(`organizationId`, `importKey`);

-- CreateIndex
CREATE UNIQUE INDEX `patient_documents_importKey_key` ON `patient_documents`(`importKey`);

-- CreateIndex
CREATE UNIQUE INDEX `patients_organizationId_externalId_key` ON `patients`(`organizationId`, `externalId`);

-- CreateIndex
CREATE INDEX `tasks_roleId_status_idx` ON `tasks`(`roleId`, `status`);

-- CreateIndex
CREATE INDEX `tasks_encounterId_issueKey_idx` ON `tasks`(`encounterId`, `issueKey`);

-- CreateIndex
CREATE UNIQUE INDEX `tasks_appointmentId_stepIndex_key` ON `tasks`(`appointmentId`, `stepIndex`);

-- AddForeignKey
ALTER TABLE `patient_documents` ADD CONSTRAINT `patient_documents_patientFormId_fkey` FOREIGN KEY (`patientFormId`) REFERENCES `patient_forms`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_visitTypeId_fkey` FOREIGN KEY (`visitTypeId`) REFERENCES `visit_types`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_appointmentId_fkey` FOREIGN KEY (`appointmentId`) REFERENCES `appointments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_encounterId_fkey` FOREIGN KEY (`encounterId`) REFERENCES `encounters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `messages` ADD CONSTRAINT `messages_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `messages` ADD CONSTRAINT `messages_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_links` ADD CONSTRAINT `access_links_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `waitlist_entries` ADD CONSTRAINT `waitlist_entries_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `waitlist_entries` ADD CONSTRAINT `waitlist_entries_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `waitlist_entries` ADD CONSTRAINT `waitlist_entries_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `waitlist_entries` ADD CONSTRAINT `waitlist_entries_doctorId_fkey` FOREIGN KEY (`doctorId`) REFERENCES `doctors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `note_templates` ADD CONSTRAINT `note_templates_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `insurers` ADD CONSTRAINT `insurers_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `insurance_policies` ADD CONSTRAINT `insurance_policies_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `insurance_policies` ADD CONSTRAINT `insurance_policies_insurerId_fkey` FOREIGN KEY (`insurerId`) REFERENCES `insurers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `form_templates` ADD CONSTRAINT `form_templates_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_forms` ADD CONSTRAINT `patient_forms_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_forms` ADD CONSTRAINT `patient_forms_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_forms` ADD CONSTRAINT `patient_forms_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `form_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_accounts` ADD CONSTRAINT `patient_accounts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_account_members` ADD CONSTRAINT `patient_account_members_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `patient_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_account_members` ADD CONSTRAINT `patient_account_members_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_sessions` ADD CONSTRAINT `patient_sessions_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `patient_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `api_keys` ADD CONSTRAINT `api_keys_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `visit_types` ADD CONSTRAINT `visit_types_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `visit_type_steps` ADD CONSTRAINT `visit_type_steps_visitTypeId_fkey` FOREIGN KEY (`visitTypeId`) REFERENCES `visit_types`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `visit_type_steps` ADD CONSTRAINT `visit_type_steps_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clinical_codes` ADD CONSTRAINT `clinical_codes_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `encounter_procedures` ADD CONSTRAINT `encounter_procedures_encounterId_fkey` FOREIGN KEY (`encounterId`) REFERENCES `encounters`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billing_reviews` ADD CONSTRAINT `billing_reviews_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billing_reviews` ADD CONSTRAINT `billing_reviews_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billing_reviews` ADD CONSTRAINT `billing_reviews_encounterId_fkey` FOREIGN KEY (`encounterId`) REFERENCES `encounters`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billing_reviews` ADD CONSTRAINT `billing_reviews_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `authorizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `billing_exports` ADD CONSTRAINT `billing_exports_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `authorizations` ADD CONSTRAINT `authorizations_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `authorizations` ADD CONSTRAINT `authorizations_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `authorizations` ADD CONSTRAINT `authorizations_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `authorizations` ADD CONSTRAINT `authorizations_insurerId_fkey` FOREIGN KEY (`insurerId`) REFERENCES `insurers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `care_orders` ADD CONSTRAINT `care_orders_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `care_orders` ADD CONSTRAINT `care_orders_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `care_orders` ADD CONSTRAINT `care_orders_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `care_orders` ADD CONSTRAINT `care_orders_encounterId_fkey` FOREIGN KEY (`encounterId`) REFERENCES `encounters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `care_orders` ADD CONSTRAINT `care_orders_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `patient_documents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `emergency_accesses` ADD CONSTRAINT `emergency_accesses_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `emergency_accesses` ADD CONSTRAINT `emergency_accesses_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `secure_messages` ADD CONSTRAINT `secure_messages_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `secure_messages` ADD CONSTRAINT `secure_messages_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `patients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_items` ADD CONSTRAINT `sync_items_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_items` ADD CONSTRAINT `sync_items_integrationId_fkey` FOREIGN KEY (`integrationId`) REFERENCES `integrations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_DoctorToVisitType` ADD CONSTRAINT `_DoctorToVisitType_A_fkey` FOREIGN KEY (`A`) REFERENCES `doctors`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_DoctorToVisitType` ADD CONSTRAINT `_DoctorToVisitType_B_fkey` FOREIGN KEY (`B`) REFERENCES `visit_types`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_FormTemplateToVisitType` ADD CONSTRAINT `_FormTemplateToVisitType_A_fkey` FOREIGN KEY (`A`) REFERENCES `form_templates`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_FormTemplateToVisitType` ADD CONSTRAINT `_FormTemplateToVisitType_B_fkey` FOREIGN KEY (`B`) REFERENCES `visit_types`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

