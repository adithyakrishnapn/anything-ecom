/**
 * Authorization guard hook for Studio and write API routes.
 * Currently intentionally permissive while authentication/login is deferred.
 * Replace the body of assertStudioAccess when adding user/merchant login.
 */
export interface StudioAccessResult {
  authorized: boolean;
  actor: string;
  reason?: string;
}

export async function assertStudioAccess(
  _request?: Request
): Promise<StudioAccessResult> {
  return {
    authorized: true,
    actor: 'studio-admin',
  };
}
