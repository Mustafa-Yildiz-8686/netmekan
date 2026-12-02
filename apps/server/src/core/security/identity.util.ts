import { toLocaleLowerCase } from "@netmekan/i18n";

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "moderator",
  "mod",
  "netmekan",
  "owner",
  "root",
  "support",
  "system",
  "help",
  "security",
  "official",
  "staff",
]);

export function normalizeUsername(username: string): string {
  return toLocaleLowerCase(username.trim().normalize("NFC"), "tr");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(normalizeUsername(username));
}

/** Age on the server's UTC date; the boundary is a birthday, not a timezone guess. */
export function ageOnDate(birthDate: Date, now = new Date()): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const month = now.getUTCMonth() - birthDate.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function isAdult(birthDate: Date, now = new Date()): boolean {
  return ageOnDate(birthDate, now) >= 18;
}
