# Roles and permissions

A person has one or more roles. A role is a list of permissions. A person also has locations: they see only data from those, unless they hold `locations.all`.

The list lives in `backend/src/common/permissions.ts`. Clinics can edit roles and add their own under Staff, Roles.

## Default roles

| Permission | Allows | Super Admin | Owner | Manager | Reception | Doctor | Nurse | Billing |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `patients.view` | View patient profiles | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `patients.create` | Register patients | Yes | Yes | Yes | Yes |  |  |  |
| `patients.update` | Edit patient details | Yes | Yes | Yes | Yes | Yes | Yes |  |
| `patients.archive` | Archive and restore patients | Yes | Yes | Yes |  |  |  |  |
| `patients.documents` | View and upload patient documents | Yes | Yes | Yes |  | Yes | Yes |  |
| `appointments.view` | View the appointment calendar | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `appointments.create` | Book appointments | Yes | Yes | Yes | Yes | Yes |  |  |
| `appointments.update` | Reschedule, check in and complete appointments | Yes | Yes | Yes | Yes | Yes | Yes |  |
| `appointments.cancel` | Cancel appointments | Yes | Yes | Yes | Yes |  |  |  |
| `doctors.view` | View doctors and availability | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `doctors.manage` | Edit doctor profiles | Yes | Yes | Yes |  |  |  |  |
| `schedules.manage` | Edit doctor schedules and time off | Yes | Yes | Yes |  |  |  |  |
| `encounters.view` | View visits and medical history | Yes | Yes |  |  | Yes | Yes |  |
| `encounters.create` | Start patient visits | Yes |  |  |  | Yes | Yes |  |
| `encounters.update` | Record clinical information | Yes |  |  |  | Yes | Yes |  |
| `encounters.sign` | Sign and lock clinical records | Yes |  |  |  | Yes |  |  |
| `prescriptions.view` | View prescriptions | Yes | Yes |  |  | Yes | Yes |  |
| `prescriptions.create` | Write and cancel prescriptions | Yes |  |  |  | Yes |  |  |
| `forms.manage` | Edit specialty forms | Yes | Yes |  |  |  |  |  |
| `labs.view` | View lab orders and results | Yes | Yes |  |  | Yes | Yes |  |
| `labs.manage` | Order lab tests and enter results | Yes |  |  |  | Yes | Yes |  |
| `ai.use` | Use the AI writing assistant | Yes |  |  |  | Yes |  |  |
| `followups.manage` | Manage the waiting list, recalls and patient messages | Yes | Yes | Yes | Yes | Yes |  |  |
| `tasks.view` | View tasks | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `tasks.manage` | Create, assign and update tasks | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `billing.view` | View invoices and payments | Yes | Yes | Yes | Yes |  |  | Yes |
| `billing.create` | Create invoices | Yes | Yes | Yes | Yes |  |  | Yes |
| `billing.update` | Record payments and void invoices | Yes | Yes | Yes | Yes |  |  | Yes |
| `billing.discount` | Give invoice discounts | Yes | Yes | Yes |  |  |  | Yes |
| `billing.refund` | Record refunds | Yes | Yes | Yes |  |  |  | Yes |
| `services.manage` | Edit the service price list | Yes | Yes | Yes |  |  |  | Yes |
| `insurance.manage` | Manage insurers and claims | Yes | Yes | Yes |  |  |  | Yes |
| `coding.view` | View visit codes and the billing check | Yes | Yes | Yes |  |  |  | Yes |
| `coding.manage` | Edit visit codes, hold visits and export them for billing | Yes | Yes | Yes |  |  |  | Yes |
| `authorizations.manage` | Manage approvals from insurers | Yes | Yes | Yes | Yes | Yes |  | Yes |
| `records.restricted` | Open restricted patient records and mark records as restricted | Yes | Yes |  |  |  |  |  |
| `inventory.view` | View stock | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `inventory.manage` | Receive and correct stock | Yes | Yes | Yes |  |  | Yes |  |
| `expenses.manage` | Record clinic expenses | Yes | Yes | Yes |  |  |  | Yes |
| `payroll.manage` | Edit salaries and run payroll | Yes | Yes | Yes |  |  |  |  |
| `reports.view` | View activity reports | Yes | Yes | Yes |  |  |  | Yes |
| `reports.financial` | View revenue and payment reports | Yes | Yes | Yes |  |  |  | Yes |
| `locations.view` | View clinic locations | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `locations.manage` | Create and edit locations | Yes | Yes |  |  |  |  |  |
| `locations.all` | Access data from every location | Yes | Yes |  |  |  |  |  |
| `users.view` | View staff accounts | Yes | Yes | Yes |  |  |  |  |
| `users.manage` | Create and edit staff accounts | Yes | Yes | Yes |  |  |  |  |
| `roles.manage` | Edit roles and permissions | Yes | Yes |  |  |  |  |  |
| `settings.manage` | Edit clinic settings and integrations | Yes | Yes |  |  |  |  |  |
| `audit.view` | View the audit log | Yes | Yes |  |  |  |  |  |

## Rules that do not depend on a role

- Only the doctor of a visit can sign it. Only doctors can write or cancel prescriptions.
- Nobody can change their own account's roles.
- Nobody can create or edit a role with permissions they do not hold.
- Nobody can give a role stronger than their own. One exception: people with `roles.manage` can give clinical rights to staff, so an owner can add doctors and nurses. This does not apply to roles that also contain `roles.manage`.
- The Super Admin role cannot be edited.
- Super Admin has full access to its own clinic group only. New clinic groups are created with `org:create`.

## Check a permission

API, on the route. This is the check that counts:

```ts
@RequirePermission("patients.view") @Get()
```

Website, to hide what a person cannot use:

```tsx
const { can } = usePermissions();
{can("patients.create") && <Button>Register patient</Button>}
```

## Add a permission

1. Add the key and description to `PERMISSIONS`.
2. Add it to the right entries in `DEFAULT_ROLES`. These are used for new clinics and demo data.
3. Add the key to `Permission` in `frontend/src/types/api.ts`.
4. For existing clinics, write a migration that inserts the row in the permission table. Then give it to roles in the app, or in the same migration.
5. Protect the route and hide the button.
