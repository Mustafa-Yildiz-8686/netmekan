import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { hash } from "@node-rs/argon2";
import { config as loadEnv } from "dotenv";
import { createPrismaClient } from "../src/index";

loadEnv({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });
loadEnv({ quiet: true });

/**
 * Development seed: idempotent, small and deterministic.
 * Modules register their flags here as they are built.
 */
const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");

const flags = [
  { key: "core", enabled: true },
  { key: "forum", enabled: false },
  { key: "chat", enabled: false },
  { key: "news", enabled: false },
  { key: "sozluk", enabled: false },
  { key: "games", enabled: false },
] as const;

const settings = [
  { key: "site.name", value: "netmekan" },
  { key: "site.default_locale", value: "tr" },
  { key: "site.default_timezone", value: "Europe/Istanbul" },
] as const;

const permissions = [
  { key: "session:read", description: "Read own sessions" },
  { key: "session:revoke", description: "Revoke own sessions" },
  { key: "user:read", description: "Read own profile" },
  { key: "user:update", description: "Update own profile" },
  { key: "user:follow", description: "Follow and unfollow users" },
  { key: "user:block", description: "Block and unblock users" },
  { key: "user:mute", description: "Mute and unmute users" },
  { key: "user:export", description: "Export own data" },
  { key: "user:delete", description: "Delete own account" },
  { key: "media:upload", description: "Upload media" },
  { key: "media:delete", description: "Delete own media" },
  { key: "post:create", description: "Create forum content" },
  { key: "post:moderate", description: "Moderate forum content" },
  { key: "user:ban", description: "Apply sanctions to users" },
  { key: "admin:access", description: "Access the admin panel" },
] as const;

const rolePermissions: Record<string, string[]> = {
  member: [
    "session:read",
    "session:revoke",
    "user:read",
    "user:update",
    "user:follow",
    "user:block",
    "user:mute",
    "user:export",
    "user:delete",
    "media:upload",
    "media:delete",
  ],
  moderator: [
    "session:read",
    "session:revoke",
    "user:read",
    "user:update",
    "user:follow",
    "user:block",
    "user:mute",
    "user:export",
    "user:delete",
    "media:upload",
    "media:delete",
    "post:create",
    "post:moderate",
    "user:ban",
  ],
  admin: permissions.map((permission) => permission.key),
  owner: permissions.map((permission) => permission.key),
};

const disposableEmailDomains = [
  "10minutemail.com",
  "dispostable.com",
  "getnada.com",
  "guerrillamail.com",
  "maildrop.cc",
  "mailinator.com",
  "sharklasers.com",
  "temp-mail.org",
  "tempmail.com",
  "throwawaymail.com",
  "trashmail.com",
  "yopmail.com",
];

function generatePublicId(length = 10): string {
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length] ?? "0";
  return id;
}

function normalizeUsername(username: string): string {
  return username.trim().toLocaleLowerCase("tr-TR");
}

async function seedAuthorization(): Promise<Map<string, string>> {
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      create: permission,
      update: { description: permission.description },
    });
  }

  const roleIds = new Map<string, string>();
  for (const [key, name] of [
    ["member", "Üye"],
    ["moderator", "Moderatör"],
    ["admin", "Yönetici"],
    ["owner", "Sahip"],
  ] as const) {
    const role = await prisma.role.upsert({
      where: { key },
      create: { id: randomUUID(), key, name },
      update: { name },
    });
    roleIds.set(key, role.id);

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: (rolePermissions[key] ?? []).map((permissionKey) => ({
        roleId: role.id,
        permissionKey,
      })),
    });
  }

  return roleIds;
}

async function seedOwner(roleIds: Map<string, string>): Promise<void> {
  const email = process.env.SEED_OWNER_EMAIL || "owner@netmekan.local";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.warn(`Seed: owner account already exists (${email}); password unchanged.`);
    return;
  }

  const configuredPassword = process.env.SEED_OWNER_PASSWORD;
  const password =
    configuredPassword && configuredPassword.length >= 10
      ? configuredPassword
      : randomBytes(18).toString("base64url");
  const passwordHash = await hash(password, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const username = "owner";
  const roleId = roleIds.get("owner");
  if (!roleId) throw new Error("Owner role was not seeded");

  await prisma.user.create({
    data: {
      id: randomUUID(),
      publicId: generatePublicId(),
      email,
      emailVerifiedAt: new Date(),
      username,
      usernameNormalized: normalizeUsername(username),
      displayName: "netmekan owner",
      passwordHash,
      birthDate: new Date("1990-01-01T00:00:00.000Z"),
      locale: "tr",
      timezone: "Europe/Istanbul",
      roleId,
      status: "active",
      mustChangePassword: true,
      trustLevel: 4,
      termsVersionAccepted: process.env.TERMS_VERSION ?? "2026-12-02",
      privacyVersionAccepted: process.env.PRIVACY_VERSION ?? "2026-12-02",
    },
  });

  console.warn("──────────────────────────────────────────────────────────────");
  console.warn("Seeded owner account (change the password on first login):");
  console.warn(`  email:    ${email}`);
  console.warn(`  password: ${password}`);
  console.warn("──────────────────────────────────────────────────────────────");
}

async function main(): Promise<void> {
  for (const flag of flags) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      create: { key: flag.key, enabled: flag.enabled, updatedBy: "seed" },
      update: {},
    });
  }

  for (const setting of settings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      create: { key: setting.key, value: setting.value },
      update: {},
    });
  }

  for (const domain of disposableEmailDomains) {
    await prisma.emailDomainBlock.upsert({
      where: { domain },
      create: { domain, reason: "disposable email provider" },
      update: {},
    });
  }

  const roleIds = await seedAuthorization();
  await seedOwner(roleIds);

  const flagCount = await prisma.featureFlag.count();
  const settingCount = await prisma.siteSetting.count();
  console.warn(
    `Seed complete: ${flagCount} feature flags, ${settingCount} site settings, ${permissions.length} permissions, ${roleIds.size} roles, ${disposableEmailDomains.length} blocked email domains.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
