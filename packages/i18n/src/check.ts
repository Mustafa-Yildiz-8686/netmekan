import en from "./messages/en.json";
import tr from "./messages/tr.json";

type JsonObject = { [key: string]: JsonValue };
type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

function flattenKeys(value: JsonValue, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  if (Array.isArray(value)) return [prefix];

  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return flattenKeys(child, path);
  });
}

function compare(label: string, expected: JsonObject, actual: JsonObject): string[] {
  const expectedKeys = new Set(flattenKeys(expected));
  const actualKeys = new Set(flattenKeys(actual));

  const missing = [...expectedKeys].filter((key) => !actualKeys.has(key));
  const extra = [...actualKeys].filter((key) => !expectedKeys.has(key));

  return [
    ...missing.map((key) => `${label}: missing "${key}"`),
    ...extra.map((key) => `${label}: unexpected "${key}"`),
  ];
}

const problems = [
  ...compare("en (missing/extra vs tr)", tr as JsonObject, en as JsonObject),
  ...compare("tr (missing/extra vs en)", en as JsonObject, tr as JsonObject),
];

if (problems.length > 0) {
  console.error("i18n message check failed:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
} else {
  console.warn(`i18n check passed: ${flattenKeys(tr as JsonObject).length} keys in both locales.`);
}
