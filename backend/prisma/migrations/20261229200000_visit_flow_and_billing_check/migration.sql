-- AlterTable
ALTER TABLE `appointments` ADD COLUMN `roomId` CHAR(36) NULL,
    ADD COLUMN `seriesId` CHAR(36) NULL,
    ADD COLUMN `steps` JSON NULL,
    ADD COLUMN `visitTypeId` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `encounters` ADD COLUMN `importKey` VARCHAR(120) NULL;

-- AlterTable
ALTER TABLE `form_templates` ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `insurers` ADD COLUMN `needsAuthorization` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `organizations` ADD COLUMN `emailSender` VARCHAR(80) NULL,
    ADD COLUMN `modulesOff` JSON NULL,
    ADD COLUMN `replyTo` VARCHAR(190) NULL;

-- AlterTable
ALTER TABLE `patient_documents` ADD COLUMN `patientFormId` CHAR(36) NULL,
    MODIFY `category` ENUM('DOCUMENT', 'PHOTO', 'XRAY', 'INSURANCE_CARD', 'IDENTITY', 'REFERRAL', 'RESULT') NOT NULL DEFAULT 'DOCUMENT';

-- AlterTable
ALTER TABLE `patient_forms` ADD COLUMN `appointmentId` CHAR(36) NULL,
    ADD COLUMN `correctionNote` VARCHAR(500) NULL,
    ADD COLUMN `savedAt` DATETIME(3) NULL,
    ADD COLUMN `templateVersion` INTEGER NOT NULL DEFAULT 1,
    MODIFY `status` ENUM('SENT', 'COMPLETED', 'CANCELLED', 'NEEDS_CORRECTION') NOT NULL DEFAULT 'SENT';

-- AlterTable
ALTER TABLE `patients` ADD COLUMN `externalId` VARCHAR(60) NULL,
    ADD COLUMN `guardianName` VARCHAR(120) NULL,
    ADD COLUMN `guardianPhone` VARCHAR(30) NULL,
    ADD COLUMN `guardianRelation` VARCHAR(60) NULL,
    ADD COLUMN `isRestricted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `separateFrom` JSON NULL;

-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `appointmentId` CHAR(36) NULL,
    ADD COLUMN `encounterId` CHAR(36) NULL,
    ADD COLUMN `issueKey` VARCHAR(40) NULL,
    ADD COLUMN `roleId` CHAR(36) NULL,
    ADD COLUMN `stepIndex` INTEGER NULL;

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
ALTER TABLE `_DoctorToVisitType` ADD CONSTRAINT `_DoctorToVisitType_A_fkey` FOREIGN KEY (`A`) REFERENCES `doctors`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_DoctorToVisitType` ADD CONSTRAINT `_DoctorToVisitType_B_fkey` FOREIGN KEY (`B`) REFERENCES `visit_types`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_FormTemplateToVisitType` ADD CONSTRAINT `_FormTemplateToVisitType_A_fkey` FOREIGN KEY (`A`) REFERENCES `form_templates`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_FormTemplateToVisitType` ADD CONSTRAINT `_FormTemplateToVisitType_B_fkey` FOREIGN KEY (`B`) REFERENCES `visit_types`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

