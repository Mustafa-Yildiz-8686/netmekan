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
  status: string;
}

export interface RequestAuth {
  user: AuthUser;
  token: string;
  sessionId: string;
  csrfToken: string;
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
