import path from "node:path";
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
  { key: "core", enabled: true, description: "Foundation: shell, health, flags" },
  { key: "forum", enabled: false, description: "Forum module (Phase 4)" },
  { key: "chat", enabled: false, description: "Chat module (Phase 9)" },
  { key: "news", enabled: false, description: "News module (Phase 10)" },
  { key: "sozluk", enabled: false, description: "Sözlük module (Phase 11)" },
  { key: "games", enabled: false, description: "Games module (Phase 13)" },
] as const;

const settings = [
  { key: "site.name", value: "netmekan" },
  { key: "site.default_locale", value: "tr" },
  { key: "site.default_timezone", value: "Europe/Istanbul" },
] as const;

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

  const flagCount = await prisma.featureFlag.count();
  const settingCount = await prisma.siteSetting.count();
  console.warn(`Seed complete: ${flagCount} feature flags, ${settingCount} site settings.`);
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
