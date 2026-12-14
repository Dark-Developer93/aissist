/**
 * Client-side workspace org id injected into Neon API fetches.
 * Set by WorkspaceProvider; null means personal workspace.
 */
let activeOrgId: string | null = null;

export function setActiveWorkspaceOrgId(orgId: string | null): void {
  activeOrgId = orgId;
}

export function getActiveWorkspaceOrgId(): string | null {
  return activeOrgId;
}
