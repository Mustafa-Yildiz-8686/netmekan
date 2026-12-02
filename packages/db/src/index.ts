import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

export { PrismaClient, Prisma } from "./generated/prisma/client";
export type {
  AuthToken,
  AuditLog,
  EmailDomainBlock,
  LoginAttempt,
  Role,
  Session,
  User,
  UserConsent,
  Category,
  Board,
  Thread,
  Post,
  PostRevision,
  Tag,
  ThreadTag,
  Reaction,
  Bookmark,
  Subscription,
  ReadState,
  Draft,
  Poll,
  PollOption,
  PollVote,
  Notification,
  NotificationPreference,
} from "./generated/prisma/client";

/**
 * Project-wide Prisma client. Prisma ORM 7 requires a driver adapter; the
 * connection URL is passed explicitly so bootstrap can validate config first.
 */
export class NetmekanPrismaClient extends PrismaClient {
  constructor(databaseUrl: string) {
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to create the Prisma client");
    }
    super({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  }
}

export function createPrismaClient(databaseUrl: string): NetmekanPrismaClient {
  return new NetmekanPrismaClient(databaseUrl);
}
