import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "auth:isPublic";
export const PERMISSION_KEY = "auth:permission";

/** No session required. The guard still loads a session if a cookie exists. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Authenticated route requiring a specific permission from the user's role. */
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_KEY, permission);
