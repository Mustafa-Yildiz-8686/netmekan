export const STATIC_PAGES = {
  about: {
    titleKey: "aboutTitle",
    descriptionKey: "aboutDescription",
    bodyKey: "aboutBody",
    draft: false,
  },
  contact: {
    titleKey: "contactTitle",
    descriptionKey: "contactDescription",
    bodyKey: "contactNotice",
    draft: false,
  },
  rules: {
    titleKey: "rulesTitle",
    descriptionKey: "rulesDescription",
    bodyKey: "rulesBody",
    draft: true,
  },
  privacy: {
    titleKey: "privacyTitle",
    descriptionKey: "privacyDescription",
    bodyKey: "privacyBody",
    draft: true,
  },
  terms: {
    titleKey: "termsTitle",
    descriptionKey: "termsDescription",
    bodyKey: "termsBody",
    draft: true,
  },
  cookies: {
    titleKey: "cookiesTitle",
    descriptionKey: "cookiesDescription",
    bodyKey: "cookiesBody",
    draft: true,
  },
  accessibility: {
    titleKey: "accessibilityTitle",
    descriptionKey: "accessibilityDescription",
    bodyKey: "accessibilityBody",
    draft: false,
  },
  credits: {
    titleKey: "creditsTitle",
    descriptionKey: "creditsDescription",
    bodyKey: "creditsBody",
    draft: false,
  },
  faq: {
    titleKey: "faqTitle",
    descriptionKey: "faqDescription",
    bodyKey: "faqBody",
    draft: false,
  },
  security: {
    titleKey: "securityTitle",
    descriptionKey: "securityDescription",
    bodyKey: "securityBody",
    draft: false,
  },
  status: {
    titleKey: "statusTitle",
    descriptionKey: "statusDescription",
    bodyKey: "statusNote",
    draft: false,
  },
  "how-its-built": {
    titleKey: "howItsBuiltTitle",
    descriptionKey: "howItsBuiltDescription",
    bodyKey: "howItsBuiltBody",
    draft: false,
  },
} as const;

export type StaticSlug = keyof typeof STATIC_PAGES;

export function isStaticSlug(value: string): value is StaticSlug {
  return value in STATIC_PAGES;
}
