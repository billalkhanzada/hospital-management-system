-- Adds the new permissions and grants them to the built-in roles of existing clinics.
INSERT IGNORE INTO `permissions` (`key`, `module`, `description`) VALUES
  ('labs.view', 'labs', 'View lab orders and results'),
  ('labs.manage', 'labs', 'Order lab tests and enter results'),
  ('ai.use', 'ai', 'Use the AI writing assistant'),
  ('followups.manage', 'followups', 'Manage the waiting list, recalls and patient messages'),
  ('insurance.manage', 'insurance', 'Manage insurers and claims'),
  ('inventory.view', 'inventory', 'View stock'),
  ('inventory.manage', 'inventory', 'Receive and correct stock'),
  ('expenses.manage', 'expenses', 'Record clinic expenses'),
  ('payroll.manage', 'payroll', 'Edit salaries and run payroll');

INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Super Admin' AND p.`key` IN ('labs.view', 'labs.manage', 'ai.use', 'followups.manage', 'insurance.manage', 'inventory.view', 'inventory.manage', 'expenses.manage', 'payroll.manage');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Clinic Owner' AND p.`key` IN ('labs.view', 'followups.manage', 'insurance.manage', 'inventory.view', 'inventory.manage', 'expenses.manage', 'payroll.manage');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Clinic Manager' AND p.`key` IN ('followups.manage', 'insurance.manage', 'inventory.view', 'inventory.manage', 'expenses.manage', 'payroll.manage');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Receptionist' AND p.`key` IN ('followups.manage', 'inventory.view');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Doctor' AND p.`key` IN ('labs.view', 'labs.manage', 'ai.use', 'inventory.view', 'followups.manage');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Nurse / Clinical Assistant' AND p.`key` IN ('labs.view', 'labs.manage', 'inventory.view', 'inventory.manage');
INSERT IGNORE INTO `role_permissions` (`roleId`, `permissionKey`) SELECT r.`id`, p.`key` FROM `roles` r JOIN `permissions` p WHERE r.`isSystem` = 1 AND r.`name` = 'Billing Staff' AND p.`key` IN ('insurance.manage', 'expenses.manage', 'inventory.view');
