import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "auth:isPublic";
export const PERMISSION_KEY = "auth:permission";
export const MFA_PENDING_ALLOWED_KEY = "auth:mfaPendingAllowed";
export const PASSWORD_CHANGE_PENDING_ALLOWED_KEY = "auth:passwordChangePendingAllowed";

/** No session required. The guard still loads a session if a cookie exists. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Authenticated route requiring a specific permission from the user's role. */
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_KEY, permission);

/** Route reachable with a session that has not completed the second factor. */
export const MfaPendingAllowed = () => SetMetadata(MFA_PENDING_ALLOWED_KEY, true);

/** Route reachable while the account must still change its seeded password. */
export const PasswordChangePendingAllowed = () =>
  SetMetadata(PASSWORD_CHANGE_PENDING_ALLOWED_KEY, true);
