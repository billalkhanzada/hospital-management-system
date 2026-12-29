-- Adds the new permissions and grants them to the built-in roles of existing clinics.
INSERT IGNORE INTO `permissions` (`key`, `module`, `description`) VALUES
  ('coding.view', 'coding', 'View visit codes and the billing check'),
  ('coding.manage', 'coding', 'Edit visit codes, hold visits and export them for billing'),
  ('authorizations.manage', 'authorizations', 'Manage approvals from insurers'),
  ('records.restricted', 'records', 'Open restricted patient records and mark records as restricted');

INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`)
SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p
WHERE r.`isSystem` = 1 AND (
  (r.`name` IN ('Super Admin', 'Clinic Owner') AND p.`key` IN ('coding.view', 'coding.manage', 'authorizations.manage', 'records.restricted'))
  OR (r.`name` IN ('Clinic Manager', 'Billing Staff') AND p.`key` IN ('coding.view', 'coding.manage', 'authorizations.manage'))
  OR (r.`name` IN ('Receptionist', 'Doctor') AND p.`key` = 'authorizations.manage')
);

-- Gives every existing clinic a first set of visit types with steps.
INSERT INTO `visit_types` (`id`, `organizationId`, `name`, `minutes`)
SELECT UUID(), o.`id`, t.`name`, t.`minutes` FROM `organizations` o
CROSS JOIN (SELECT 'Consultation' AS `name`, 30 AS `minutes` UNION ALL SELECT 'Follow-up', 15 UNION ALL SELECT 'Procedure', 60 UNION ALL SELECT 'Check-up', 30) t;

INSERT INTO `visit_type_steps` (`id`, `visitTypeId`, `position`, `title`, `roleId`, `dueMinutes`, `completesOn`)
SELECT UUID(), v.`id`, s.`position`, s.`title`, r.`id`, s.`minutes`, s.`event` FROM `visit_types` v
CROSS JOIN (
  SELECT 0 AS `position`, 'Record vitals and history' AS `title`, 'Nurse / Clinical Assistant' AS `role`, 15 AS `minutes`, 'MANUAL' AS `event`
  UNION ALL SELECT 1, 'See the patient and sign the note', 'Doctor', 60, 'NOTE_SIGNED'
  UNION ALL SELECT 2, 'Complete the billing check', 'Billing Staff', 1440, 'MANUAL'
  UNION ALL SELECT 3, 'Arrange the follow-up', 'Receptionist', 1440, 'MANUAL'
) s
JOIN `roles` r ON r.`organizationId` = v.`organizationId` AND r.`name` = s.`role` AND r.`isSystem` = 1;

UPDATE `appointments` a JOIN `visit_types` v ON v.`organizationId` = a.`organizationId`
  AND v.`name` = CASE a.`type` WHEN 'FOLLOW_UP' THEN 'Follow-up' WHEN 'PROCEDURE' THEN 'Procedure' WHEN 'CHECKUP' THEN 'Check-up' ELSE 'Consultation' END
SET a.`visitTypeId` = v.`id`;
