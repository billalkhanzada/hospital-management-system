import { deleteJson, getJson, postJson, putJson } from "@/lib/api";

export type Role = { id: string; name: string; description: string | null; isSystem: boolean; permissions: string[]; userCount: number };
export type PermissionInfo = { key: string; module: string; description: string };
export type RoleInput = { name: string; description: string; permissions: string[] };

export const CLINICAL_PERMISSIONS = ["encounters.view", "encounters.create", "encounters.update", "encounters.sign", "patients.documents", "ai.use"];
export const fetchRoles = () => getJson<Role[]>("/roles");
export const fetchPermissions = () => getJson<PermissionInfo[]>("/roles/permissions");
export const saveRole = async ({ id, ...input }: RoleInput & { id?: string }): Promise<void> => { await (id ? putJson(`/roles/${id}`, input) : postJson("/roles", input)); };
export const deleteRole = (id: string) => deleteJson(`/roles/${id}`);
