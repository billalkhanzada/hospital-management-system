# Roles and permissions

A person has one or more roles. A role is a list of permissions. A person also has locations: they see only data from those, unless they hold `locations.all`.

The list lives in `backend/src/common/permissions.ts`. Clinics can edit roles and add their own under Staff, Roles.

## Default roles

| Permission | Allows | Group admin | Manager | Front desk | Provider | Assistant | Billing |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `patients.view` | View patient profiles | Yes | Yes | Yes | Yes | Yes | Yes |
| `patients.create` | Register patients | Yes | Yes | Yes |  |  |  |
| `patients.update` | Edit patient details | Yes | Yes | Yes | Yes | Yes |  |
| `patients.archive` | Archive and restore patients | Yes | Yes |  |  |  |  |
| `patients.documents` | View and upload patient documents |  |  |  | Yes | Yes |  |
| `appointments.view` | View the appointment calendar | Yes | Yes | Yes | Yes | Yes | Yes |
| `appointments.create` | Book appointments | Yes | Yes | Yes | Yes |  |  |
| `appointments.update` | Reschedule, check in and complete appointments | Yes | Yes | Yes | Yes | Yes |  |
| `appointments.cancel` | Cancel appointments | Yes | Yes | Yes |  |  |  |
| `doctors.view` | View doctors and availability | Yes | Yes | Yes | Yes | Yes | Yes |
| `doctors.manage` | Edit doctor profiles | Yes | Yes |  |  |  |  |
| `schedules.manage` | Edit doctor schedules and time off | Yes | Yes |  |  |  |  |
| `encounters.view` | View visits and medical history |  |  |  | Yes | Yes |  |
| `encounters.create` | Start patient visits |  |  |  | Yes | Yes |  |
| `encounters.update` | Record clinical information |  |  |  | Yes | Yes |  |
| `encounters.sign` | Sign and lock clinical records |  |  |  | Yes |  |  |
| `forms.manage` | Edit forms, note templates and code lists | Yes |  |  |  |  |  |
| `ai.use` | Use the AI writing assistant |  |  |  | Yes |  |  |
| `followups.manage` | Manage the waiting list and patient messages | Yes | Yes | Yes | Yes |  |  |
| `tasks.view` | View tasks | Yes | Yes | Yes | Yes | Yes | Yes |
| `tasks.manage` | Create, assign and update tasks | Yes | Yes | Yes | Yes | Yes | Yes |
| `insurance.view` | View a patient's insurance | Yes | Yes | Yes | Yes | Yes | Yes |
| `insurance.update` | Edit a patient's insurance | Yes | Yes | Yes |  |  | Yes |
| `insurance.manage` | Edit the list of insurers | Yes | Yes |  |  |  | Yes |
| `coding.view` | View visit codes and the billing check | Yes | Yes |  |  |  | Yes |
| `coding.manage` | Edit visit codes, hold visits and export them for billing | Yes | Yes |  |  |  | Yes |
| `authorizations.manage` | Manage approvals from insurers | Yes | Yes | Yes | Yes |  | Yes |
| `records.restricted` | Open restricted patient records and mark records as restricted | Yes |  |  |  |  |  |
| `reports.view` | View activity reports | Yes | Yes |  |  |  | Yes |
| `locations.view` | View clinic locations | Yes | Yes | Yes | Yes | Yes | Yes |
| `locations.manage` | Create and edit locations | Yes |  |  |  |  |  |
| `locations.all` | Access data from every location | Yes |  |  |  |  |  |
| `users.view` | View staff accounts | Yes | Yes |  |  |  |  |
| `users.manage` | Create and edit staff accounts | Yes | Yes |  |  |  |  |
| `roles.manage` | Edit roles and permissions | Yes |  |  |  |  |  |
| `settings.manage` | Edit clinic settings and integrations | Yes |  |  |  |  |  |
| `audit.view` | View the audit log | Yes |  |  |  |  |  |

## Rules that do not depend on a role

- Only the doctor of a visit can sign it.
- Nobody can change their own account's roles.
- Nobody can create or edit a role with permissions they do not hold.
- Nobody can give a role stronger than their own. One exception: people with `roles.manage` can give clinical rights to staff, so a group admin can add providers and clinical assistants without reading clinical notes. This does not apply to roles that also contain `roles.manage`.
- The Group admin role cannot be edited. To let one admin read clinical notes, give that person a second role.
- A group admin reaches only their own clinic group. People with the operator right (`platform:admin`) add and pause groups under Clinic groups; they see counts, never patient records.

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
