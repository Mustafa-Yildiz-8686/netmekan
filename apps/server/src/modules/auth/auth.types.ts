export interface AuthUser {
  id: string;
  publicId: string;
  username: string;
  displayName: string;
  emailVerified: boolean;
  roleId: string;
  roleKey: string;
  locale: "tr" | "en";
  trustLevel: number;
  createdAt: Date;
  status: string;
  mustChangePassword: boolean;
}

export interface RequestAuth {
  user: AuthUser;
  token: string;
  sessionId: string;
  csrfToken: string;
  mfaVerified: boolean;
  rememberMe: boolean;
}

export interface SessionContext {
  ipHash: string;
  userAgentSummary: string;
  requestId?: string;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: RequestAuth;
  }
}
