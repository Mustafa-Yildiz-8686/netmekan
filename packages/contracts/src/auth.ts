import { z } from "zod";

export const LocaleSchema = z.enum(["tr", "en"]);
export type Locale = z.infer<typeof LocaleSchema>;

export const UsernameSchema = z
  .string()
  .min(3, "Kullanıcı adı en az 3 karakter olmalı")
  .max(24, "Kullanıcı adı en fazla 24 karakter olabilir")
  .regex(
    /^[a-zA-Z0-9_.çğıöşüÇĞİÖŞÜ]+$/u,
    "Yalnızca harf, rakam, nokta ve alt çizgi kullanılabilir",
  );

export const PasswordSchema = z
  .string()
  .min(10, "Şifre en az 10 karakter olmalı")
  .max(128, "Şifre en fazla 128 karakter olabilir");

export const RegisterRequestSchema = z.object({
  email: z.email("Geçerli bir e-posta gir").max(254).toLowerCase().trim(),
  username: UsernameSchema.trim(),
  password: PasswordSchema,
  birthDate: z.iso.date(),
  acceptTerms: z.literal(true),
  acknowledgePrivacy: z.literal(true),
  newsletter: z.boolean().default(false),
  locale: LocaleSchema.default("tr"),
  turnstileToken: z.string().min(1).max(4096),
  /** Honeypot: must be empty. Bots fill every input they find. */
  website: z.string().max(0).optional(),
  /** Client timestamp; forms completed unrealistically fast are rejected. */
  startedAt: z.number().int().positive(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  identifier: z.string().min(3).max(254).trim(),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
  turnstileToken: z.string().max(4096).optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const ForgotPasswordRequestSchema = z.object({
  email: z.email().max(254).toLowerCase().trim(),
  locale: LocaleSchema.default("tr"),
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string().min(20).max(512),
  password: PasswordSchema,
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

export const VerifyEmailRequestSchema = z.object({
  token: z.string().min(20).max(512),
});
export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;

export const CheckUsernameQuerySchema = z.object({
  u: UsernameSchema,
});
export type CheckUsernameQuery = z.infer<typeof CheckUsernameQuerySchema>;

export const UserSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  username: z.string(),
  displayName: z.string(),
  emailVerified: z.boolean(),
  role: z.string(),
  locale: LocaleSchema,
  trustLevel: z.number().int().min(0).max(4),
  mustChangePassword: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type UserSummary = z.infer<typeof UserSummarySchema>;

export const AuthSuccessSchema = z.object({
  user: UserSummarySchema,
  csrfToken: z.string(),
  verificationRequired: z.boolean(),
});
export type AuthSuccess = z.infer<typeof AuthSuccessSchema>;

export const MfaRequiredResponseSchema = z.object({
  mfaRequired: z.literal(true),
  csrfToken: z.string(),
});
export type MfaRequiredResponse = z.infer<typeof MfaRequiredResponseSchema>;

export const MfaSetupResponseSchema = z.object({
  secret: z.string(),
  otpauthUrl: z.string(),
  qrDataUrl: z.string(),
});
export type MfaSetupResponse = z.infer<typeof MfaSetupResponseSchema>;

export const MfaStatusResponseSchema = z.object({
  enabled: z.boolean(),
  recoveryCodesRemaining: z.number().int().nonnegative(),
});
export type MfaStatusResponse = z.infer<typeof MfaStatusResponseSchema>;

export const MfaCodeRequestSchema = z.object({
  code: z.string().min(6).max(64),
});
export type MfaCodeRequest = z.infer<typeof MfaCodeRequestSchema>;

export const MfaEnableResponseSchema = z.object({
  recoveryCodes: z.array(z.string()),
});
export type MfaEnableResponse = z.infer<typeof MfaEnableResponseSchema>;

export const MfaDisableRequestSchema = z.object({
  password: z.string().min(1).max(128),
});
export type MfaDisableRequest = z.infer<typeof MfaDisableRequestSchema>;

export const PasswordChangeRequestSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: PasswordSchema,
});
export type PasswordChangeRequest = z.infer<typeof PasswordChangeRequestSchema>;

export const EmailChangeRequestSchema = z.object({
  newEmail: z.email("Geçerli bir e-posta gir").max(254).toLowerCase().trim(),
  password: z.string().min(1).max(128),
});
export type EmailChangeRequest = z.infer<typeof EmailChangeRequestSchema>;

export const EmailChangeConfirmRequestSchema = z.object({
  token: z.string().min(20).max(512),
});
export type EmailChangeConfirmRequest = z.infer<typeof EmailChangeConfirmRequestSchema>;

export const UsernameChangeRequestSchema = z.object({
  username: UsernameSchema.trim(),
  password: z.string().min(1).max(128),
});
export type UsernameChangeRequest = z.infer<typeof UsernameChangeRequestSchema>;

export const AccountPasswordRequestSchema = z.object({
  password: z.string().min(1).max(128),
});
export type AccountPasswordRequest = z.infer<typeof AccountPasswordRequestSchema>;

export const AccountDeleteRequestSchema = z.object({
  password: z.string().min(1).max(128),
  confirmation: z.literal("DELETE"),
});
export type AccountDeleteRequest = z.infer<typeof AccountDeleteRequestSchema>;

export const ContactRequestSchema = z.object({
  name: z.string().min(2).max(80).trim(),
  email: z.email().max(254).toLowerCase().trim(),
  subject: z.string().min(3).max(120).trim(),
  message: z.string().min(20).max(5000).trim(),
  turnstileToken: z.string().min(1).max(4096),
  /** Honeypot: must be empty. */
  website: z.string().max(0).optional(),
  /** Client timestamp; forms completed unrealistically fast are rejected. */
  startedAt: z.number().int().positive(),
});
export type ContactRequest = z.infer<typeof ContactRequestSchema>;

export const SessionResponseSchema = z.object({
  user: UserSummarySchema.nullable(),
  csrfToken: z.string().nullable(),
  mfaRequired: z.boolean(),
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

export const MeSessionSchema = z.object({
  id: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  userAgentSummary: z.string().nullable(),
  current: z.boolean(),
});
export type MeSession = z.infer<typeof MeSessionSchema>;

export const MeSessionsResponseSchema = z.object({
  sessions: z.array(MeSessionSchema),
});
export type MeSessionsResponse = z.infer<typeof MeSessionsResponseSchema>;

export const UsernameCheckResponseSchema = z.object({
  available: z.boolean(),
  reason: z.string().optional(),
});
export type UsernameCheckResponse = z.infer<typeof UsernameCheckResponseSchema>;

export const SimpleStatusSchema = z.object({
  status: z.literal("ok"),
  message: z.string(),
});
export type SimpleStatus = z.infer<typeof SimpleStatusSchema>;

export const AUTH_ERROR_CODES = {
  invalidCredentials: "auth.invalid_credentials",
  unauthenticated: "auth.unauthenticated",
  forbidden: "auth.forbidden",
  emailTaken: "auth.email_taken",
  usernameTaken: "auth.username_taken",
  underage: "auth.underage",
  tokenInvalid: "auth.token_invalid",
  captchaFailed: "auth.captcha_failed",
  rateLimited: "auth.rate_limited",
  registrationClosed: "auth.registration_closed",
  alreadyVerified: "auth.already_verified",
  mfaRequired: "auth.mfa_required",
  csrfFailed: "auth.csrf_failed",
  originRejected: "auth.origin_rejected",
} as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];
