export type AppRole = "user" | "admin";

export class AdminGuardError extends Error {
  readonly code:
    | "self_demote"
    | "last_admin"
    | "invalid_role"
    | "not_found"
    | "forbidden";

  constructor(
    code:
      | "self_demote"
      | "last_admin"
      | "invalid_role"
      | "not_found"
      | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "AdminGuardError";
    this.code = code;
  }
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin";
}

export function parseAppRole(value: unknown): AppRole | null {
  if (value === "user" || value === "admin") return value;
  return null;
}

/**
 * Protects against demoting yourself or removing the last remaining admin.
 * Call before writing a role change to "user".
 */
export function assertCanDemoteAdmin(options: {
  actorUserId: string;
  targetUserId: string;
  targetIsAdmin: boolean;
  adminCount: number;
}): void {
  const { actorUserId, targetUserId, targetIsAdmin, adminCount } = options;
  if (!targetIsAdmin) return;
  if (actorUserId === targetUserId) {
    throw new AdminGuardError(
      "self_demote",
      "You cannot remove your own admin role",
    );
  }
  if (adminCount <= 1) {
    throw new AdminGuardError(
      "last_admin",
      "Cannot demote the last remaining admin",
    );
  }
}

/**
 * Same last-admin / self rules when banning or deleting an admin.
 */
export function assertCanRemoveAdminAccess(options: {
  actorUserId: string;
  targetUserId: string;
  targetIsAdmin: boolean;
  adminCount: number;
  action: "ban" | "delete";
}): void {
  const { actorUserId, targetUserId, targetIsAdmin, adminCount, action } =
    options;
  if (!targetIsAdmin) return;
  if (actorUserId === targetUserId) {
    throw new AdminGuardError(
      "self_demote",
      action === "ban"
        ? "You cannot ban yourself"
        : "You cannot delete your own account from the admin dashboard",
    );
  }
  if (adminCount <= 1) {
    throw new AdminGuardError(
      "last_admin",
      action === "ban"
        ? "Cannot ban the last remaining admin"
        : "Cannot delete the last remaining admin",
    );
  }
}
