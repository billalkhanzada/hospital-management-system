import type { findUser } from "./users.repository.js";

type UserRow = NonNullable<Awaited<ReturnType<typeof findUser>>>;

// Flattens join tables into the shape the frontend uses.
export const toStaffMember = ({ staffProfile, roles, locations, ...user }: UserRow) => ({
  ...user,
  jobTitle: staffProfile?.jobTitle ?? null,
  qualifications: staffProfile?.qualifications ?? null,
  joinedOn: staffProfile?.joinedOn ?? null,
  roles: roles.map(({ role }) => role),
  locations: locations.map(({ location }) => location),
});
