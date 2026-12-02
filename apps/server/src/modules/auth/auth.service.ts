import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { User } from "@netmekan/db";
import {
  AUTH_ERROR_CODES,
  type AccountDeleteRequest,
  type AccountPasswordRequest,
  type AuthSuccess,
  type CheckUsernameQuery,
  type EmailChangeConfirmRequest,
  type EmailChangeRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type Locale,
  type MeSessionsResponse,
  type PasswordChangeRequest,
  type RegisterRequest,
  type ResetPasswordRequest,
  type SessionResponse,
  type SimpleStatus,
  type UserSummary,
  type UsernameChangeRequest,
  type VerifyEmailRequest,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { AuditService } from "../../core/security/audit.service.js";
import { BreachService } from "../../core/security/breach.service.js";
import { CaptchaService } from "../../core/security/captcha.service.js";
import {
  generatePublicId,
  generateToken,
  hashIdentifier,
  hashToken,
} from "../../core/security/crypto.util.js";
import {
  isAdult,
  isReservedUsername,
  normalizeEmail,
  normalizeUsername,
} from "../../core/security/identity.util.js";
import { MailService } from "../../core/mail/mail.service.js";
import { MfaService } from "../../core/security/mfa.service.js";
import { PasswordService } from "../../core/security/password.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import { ReputationService } from "../reputation/reputation.service.js";
import { SessionService } from "./session.service.js";
import type { RequestAuth, SessionContext } from "./auth.types.js";

export interface RequestContext {
  ip: string;
  userAgent: string;
  requestId?: string;
}

interface AuthSuccessResult extends AuthSuccess {
  kind: "success";
  token: string;
  rememberMe: boolean;
}

interface MfaPendingResult {
  kind: "mfa";
  mfaRequired: true;
  token: string;
  rememberMe: boolean;
  csrfToken: string;
  user: UserSummary;
}

export type AuthResult = AuthSuccessResult | MfaPendingResult;

type UserWithRole = User & {
  role: { key: string };
  mfaTotp?: { enabledAt: Date | null } | null;
};

const EMAIL_VERIFY_TTL_SECONDS = 60 * 60 * 24;
const PASSWORD_RESET_TTL_SECONDS = 60 * 30;
const EMAIL_CHANGE_TTL_SECONDS = 60 * 60;
const LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60;
const CAPTCHA_AFTER_FAILURES = 3;
const USERNAME_CHANGE_COOLDOWN_DAYS = 30;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly passwords: PasswordService,
    private readonly captcha: CaptchaService,
    private readonly rateLimiter: RateLimitService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly mfa: MfaService,
    private readonly breach: BreachService,
    private readonly reputation: ReputationService,
  ) {}

  async register(input: RegisterRequest, context: RequestContext): Promise<SimpleStatus> {
    if (this.config.registrationMode !== "open") {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.registrationClosed,
        message: "Şu anda yeni kayıt alınmıyor.",
      });
    }

    if (input.website) {
      throw new BadRequestException({
        code: "auth.invalid_request",
        message: "Form doğrulanamadı.",
      });
    }

    const elapsed = Date.now() - input.startedAt;
    // 100 ms is a bot-speed heuristic, not a security boundary; Turnstile and
    // the honeypot do the real work. Keep it low enough for fast humans/E2E.
    if (elapsed < 100 || elapsed > 24 * 60 * 60 * 1_000) {
      throw new BadRequestException({
        code: "auth.invalid_request",
        message: "Form doğrulanamadı.",
      });
    }

    const birthDate = new Date(`${input.birthDate}T00:00:00.000Z`);
    if (Number.isNaN(birthDate.getTime()) || !isAdult(birthDate)) {
      // Do not store birth date or create an account. The message is generic.
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.underage,
        message: "netmekan yalnızca 18 yaş ve üzeri kullanıcılar içindir.",
      });
    }

    const captchaOk = await this.captcha.verify(input.turnstileToken, context.ip);
    if (!captchaOk) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.captchaFailed,
        message: "Bot doğrulaması başarısız oldu. Sayfayı yenileyip tekrar dene.",
      });
    }

    const email = normalizeEmail(input.email);
    const username = input.username.trim();
    const usernameNormalized = normalizeUsername(username);
    const ipHash = this.hashIp(context.ip);
    const emailHash = hashIdentifier(email, this.config.ipHashSalt);

    const ipLimit = await this.rateLimiter.consume(`register:ip:${ipHash}`, 5, 3_600);
    if (!ipLimit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla kayıt denemesi." },
        429,
      );
    }
    await this.rateLimiter.consume(`register:email:${emailHash}`, 3, 3_600);

    if (await this.breach.isBreached(input.password)) {
      throw new BadRequestException({
        code: "auth.password_breached",
        message: "Bu şifre bilinen bir veri sızıntısında göründü. Başka bir şifre seç.",
      });
    }

    const blockedDomain = await this.prisma.emailDomainBlock.findUnique({
      where: { domain: email.split("@")[1] ?? "" },
    });
    if (blockedDomain) {
      throw new BadRequestException({
        code: "auth.email_domain_blocked",
        message: "Bu e-posta sağlayıcısı kabul edilmiyor. Lütfen başka bir adres kullan.",
      });
    }

    const existingEmail = await this.prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      // Neutral response: never reveal whether an email is registered.
      await this.mail.sendAccountExists(
        email,
        existingEmail.displayName,
        this.toLocale(existingEmail.locale),
      );
      return { status: "ok", message: "verification_sent" };
    }

    if (isReservedUsername(username)) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı ayrılmış.",
      });
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { usernameNormalized },
    });
    if (existingUsername) {
      throw new ConflictException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı alınmış.",
      });
    }

    const reservedUsername = await this.prisma.usernameHistory.findUnique({
      where: { usernameNormalized },
    });
    if (reservedUsername && reservedUsername.reservedUntil > new Date()) {
      throw new ConflictException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı kısa süreliğine ayrıldı.",
      });
    }

    const role = await this.prisma.role.findUnique({ where: { key: "member" } });
    if (!role) throw new Error("member role is missing; run the seed");

    const passwordHash = await this.passwords.hash(input.password);
    const verificationToken = generateToken();

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id: uuidv7(),
          publicId: this.generateUniquePublicId(),
          email,
          username,
          usernameNormalized,
          displayName: username,
          passwordHash,
          birthDate,
          locale: input.locale,
          timezone: "Europe/Istanbul",
          roleId: role.id,
          status: "active",
          trustLevel: 0,
          termsVersionAccepted: this.config.termsVersion,
          privacyVersionAccepted: this.config.privacyVersion,
        },
      });

      await tx.userConsent.createMany({
        data: [
          {
            id: uuidv7(),
            userId: created.id,
            kind: "terms",
            version: this.config.termsVersion,
            ipHash,
          },
          {
            id: uuidv7(),
            userId: created.id,
            kind: "privacy",
            version: this.config.privacyVersion,
            ipHash,
          },
          ...(input.newsletter
            ? [
                {
                  id: uuidv7(),
                  userId: created.id,
                  kind: "newsletter" as const,
                  version: this.config.termsVersion,
                  ipHash,
                },
              ]
            : []),
        ],
      });

      await tx.authToken.create({
        data: {
          id: uuidv7(),
          userId: created.id,
          type: "email_verify",
          tokenHash: hashToken(verificationToken),
          expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_SECONDS * 1_000),
        },
      });

      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: created.id,
          action: "auth.register",
          targetType: "user",
          targetId: created.id,
          ipHash,
          requestId: context.requestId,
        },
      });

      return created;
    });

    await this.mail.sendVerification(
      email,
      user.displayName,
      this.toLocale(input.locale),
      verificationToken,
    );
    return { status: "ok", message: "verification_sent" };
  }

  async login(
    input: LoginRequest,
    context: RequestContext,
    existingToken?: string,
  ): Promise<AuthResult> {
    const identifier = input.identifier.trim();
    const identifierHash = hashIdentifier(normalizeEmail(identifier), this.config.ipHashSalt);
    const ipHash = this.hashIp(context.ip);

    const ipLimit = await this.rateLimiter.consume(`login:ip:${ipHash}`, 10, 60);
    const accountLimit = await this.rateLimiter.consume(`login:account:${identifierHash}`, 5, 300);
    if (!ipLimit.allowed || !accountLimit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla giriş denemesi. Biraz bekle." },
        429,
      );
    }

    const failures = await this.rateLimiter.getCounter(`login:fail:${identifierHash}`);
    if (failures >= CAPTCHA_AFTER_FAILURES) {
      const captchaOk = await this.captcha.verify(input.turnstileToken, context.ip);
      if (!captchaOk) {
        throw new BadRequestException({
          code: AUTH_ERROR_CODES.captchaFailed,
          message: "Devam etmek için bot doğrulaması gerekiyor.",
        });
      }
    }

    const user = (await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizeEmail(identifier) },
          { usernameNormalized: normalizeUsername(identifier) },
        ],
      },
      include: {
        role: { select: { key: true } },
        mfaTotp: { select: { enabledAt: true } },
      },
    })) as UserWithRole | null;

    const valid = await this.passwords.verifyOrBurn(user?.passwordHash ?? null, input.password);

    if (!user || !valid || (user.status !== "active" && user.status !== "pending_deletion")) {
      await this.rateLimiter.increment(
        `login:fail:${identifierHash}`,
        LOGIN_FAILURE_WINDOW_SECONDS,
      );
      await this.recordLoginAttempt(user?.id, identifierHash, ipHash, false, "invalid_credentials");
      await this.audit.write({
        actorId: user?.id,
        action: "auth.login.failed",
        targetType: "user",
        targetId: user?.id,
        ipHash,
        requestId: context.requestId,
      });
      throw new UnauthorizedException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "E-posta/kullanıcı adı veya şifre hatalı.",
      });
    }

    await this.rateLimiter.reset(`login:fail:${identifierHash}`);
    await this.recordLoginAttempt(user.id, identifierHash, ipHash, true, "ok");

    if (existingToken) await this.sessions.revokeByToken(existingToken);

    const sessionContext = this.sessionContext(context);
    const newDevice = !(await this.sessions.hasDevice(user.id, sessionContext.userAgentSummary));

    if (user.mfaTotp?.enabledAt) {
      const pending = await this.sessions.createSession(
        user.id,
        sessionContext,
        input.rememberMe,
        false,
      );
      await this.audit.write({
        actorId: user.id,
        action: "auth.login.mfa_pending",
        targetType: "user",
        targetId: user.id,
        ipHash,
        requestId: context.requestId,
      });
      return {
        kind: "mfa",
        mfaRequired: true,
        user: this.toUserSummary(user),
        csrfToken: pending.csrfToken,
        token: pending.token,
        rememberMe: input.rememberMe,
      };
    }

    const session = await this.sessions.createSession(user.id, sessionContext, input.rememberMe);
    if (user.status === "pending_deletion") {
      await this.cancelDeletion(user.id);
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    });
    if (newDevice) {
      await this.mail.sendNewDeviceLogin(
        user.email,
        user.displayName,
        this.toLocale(user.locale),
        sessionContext.userAgentSummary,
      );
    }
    await this.audit.write({
      actorId: user.id,
      action: "auth.login",
      targetType: "user",
      targetId: user.id,
      ipHash,
      requestId: context.requestId,
    });

    return {
      kind: "success",
      user: this.toUserSummary(user),
      csrfToken: session.csrfToken,
      token: session.token,
      rememberMe: input.rememberMe,
      verificationRequired: user.emailVerifiedAt === null,
    };
  }

  async completeMfa(auth: RequestAuth, code: string, context: RequestContext): Promise<AuthResult> {
    const ok = await this.mfa.verifyLogin(auth.user.id, code);
    if (!ok) {
      throw new UnauthorizedException({
        code: "auth.mfa_invalid",
        message: "Doğrulama kodu geçersiz.",
      });
    }

    const user = (await this.prisma.user.findUnique({
      where: { id: auth.user.id },
      include: { role: { select: { key: true } } },
    })) as UserWithRole | null;
    if (!user) {
      throw new UnauthorizedException({ code: AUTH_ERROR_CODES.unauthenticated });
    }

    const sessionContext = this.sessionContext(context);
    const newDevice = !(await this.sessions.hasDevice(
      user.id,
      sessionContext.userAgentSummary,
      auth.sessionId,
    ));

    const session = await this.sessions.rotateSession(
      auth.token,
      auth.user.id,
      sessionContext,
      auth.rememberMe,
      true,
    );
    if (user.status === "pending_deletion") {
      await this.cancelDeletion(user.id);
    }
    if (newDevice) {
      await this.mail.sendNewDeviceLogin(
        user.email,
        user.displayName,
        this.toLocale(user.locale),
        sessionContext.userAgentSummary,
      );
    }
    await this.audit.write({
      actorId: user.id,
      action: "auth.mfa.completed",
      targetType: "user",
      targetId: user.id,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });

    return {
      kind: "success",
      user: this.toUserSummary(user),
      csrfToken: session.csrfToken,
      token: session.token,
      rememberMe: auth.rememberMe,
      verificationRequired: user.emailVerifiedAt === null,
    };
  }

  async getSession(auth?: RequestAuth): Promise<SessionResponse> {
    if (!auth) return { user: null, csrfToken: null, mfaRequired: false };
    if (!auth.mfaVerified) {
      return { user: null, csrfToken: auth.csrfToken, mfaRequired: true };
    }
    const user = await this.prisma.user.findUnique({
      where: { id: auth.user.id },
      include: { role: { select: { key: true } } },
    });
    if (!user) return { user: null, csrfToken: null, mfaRequired: false };
    return { user: this.toUserSummary(user), csrfToken: auth.csrfToken, mfaRequired: false };
  }

  async changePassword(
    auth: RequestAuth,
    input: PasswordChangeRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user?.passwordHash) {
      throw new BadRequestException({ code: "auth.no_password", message: "Bu hesapta şifre yok." });
    }
    if (!(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "Mevcut şifre hatalı.",
      });
    }

    if (await this.breach.isBreached(input.newPassword)) {
      throw new BadRequestException({
        code: "auth.password_breached",
        message: "Bu şifre bilinen bir veri sızıntısında göründü. Başka bir şifre seç.",
      });
    }

    const passwordHash = await this.passwords.hash(input.newPassword);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    });
    await this.sessions.revokeOthers(user.id, auth.sessionId);
    await this.mail.sendPasswordChanged(user.email, user.displayName, this.toLocale(user.locale));
    await this.audit.write({
      actorId: user.id,
      action: "auth.password.changed",
      targetType: "user",
      targetId: user.id,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });
    return { status: "ok", message: "password_changed" };
  }

  async requestEmailChange(
    auth: RequestAuth,
    input: EmailChangeRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user?.passwordHash || !(await this.passwords.verify(user.passwordHash, input.password))) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "Şifre hatalı.",
      });
    }

    const newEmail = normalizeEmail(input.newEmail);
    if (newEmail === user.email) {
      throw new BadRequestException({
        code: "auth.email_same",
        message: "Bu zaten mevcut e-posta adresin.",
      });
    }

    const limit = await this.rateLimiter.consume(`email-change:${user.id}`, 3, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla e-posta değişikliği denemesi." },
        429,
      );
    }

    const blockedDomain = await this.prisma.emailDomainBlock.findUnique({
      where: { domain: newEmail.split("@")[1] ?? "" },
    });
    if (blockedDomain) {
      throw new BadRequestException({
        code: "auth.email_domain_blocked",
        message: "Bu e-posta sağlayıcısı kabul edilmiyor.",
      });
    }

    const taken = await this.prisma.user.findUnique({ where: { email: newEmail } });
    if (taken) {
      // Neutral: the authenticated user learns nothing they could not learn by
      // trying to register, and we avoid turning this into an oracle.
      return { status: "ok", message: "email_change_sent" };
    }

    const token = generateToken();
    await this.prisma.authToken.create({
      data: {
        id: uuidv7(),
        userId: user.id,
        type: "email_change",
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_SECONDS * 1_000),
        meta: { newEmail },
      },
    });

    await this.mail.sendEmailChangeConfirm(
      newEmail,
      user.displayName,
      this.toLocale(user.locale),
      token,
      newEmail,
    );
    await this.mail.sendEmailChangeNotice(
      user.email,
      user.displayName,
      this.toLocale(user.locale),
      newEmail,
    );
    await this.audit.write({
      actorId: user.id,
      action: "auth.email.change_requested",
      targetType: "user",
      targetId: user.id,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });
    return { status: "ok", message: "email_change_sent" };
  }

  async confirmEmailChange(
    input: EmailChangeConfirmRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
      include: { user: true },
    });
    if (!token || token.type !== "email_change" || token.usedAt || token.expiresAt <= new Date()) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.tokenInvalid,
        message: "E-posta değişiklik bağlantısı geçersiz veya süresi dolmuş.",
      });
    }

    const newEmail = (token.meta as { newEmail?: string } | null)?.newEmail;
    if (!newEmail) {
      throw new BadRequestException({ code: AUTH_ERROR_CODES.tokenInvalid });
    }

    const taken = await this.prisma.user.findUnique({ where: { email: newEmail } });
    if (taken) {
      throw new ConflictException({
        code: AUTH_ERROR_CODES.emailTaken,
        message: "Bu e-posta adresi artık kullanılamıyor.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await tx.user.update({
        where: { id: token.userId },
        data: { email: newEmail, emailVerifiedAt: new Date() },
      });
      await tx.session.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: token.userId,
          action: "auth.email.changed",
          targetType: "user",
          targetId: token.userId,
          ipHash: this.hashIp(context.ip),
          requestId: context.requestId,
        },
      });
    });

    await this.mail.sendEmailChanged(
      token.user.email,
      token.user.displayName,
      this.toLocale(token.user.locale),
      newEmail,
    );
    return { status: "ok", message: "email_changed" };
  }

  async changeUsername(
    auth: RequestAuth,
    input: UsernameChangeRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user?.passwordHash || !(await this.passwords.verify(user.passwordHash, input.password))) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "Şifre hatalı.",
      });
    }

    const username = input.username.trim();
    const usernameNormalized = normalizeUsername(username);
    if (usernameNormalized === user.usernameNormalized) {
      throw new BadRequestException({
        code: "auth.username_same",
        message: "Bu zaten mevcut kullanıcı adın.",
      });
    }

    const lastChange = await this.prisma.usernameHistory.findFirst({
      where: { userId: user.id },
      orderBy: { changedAt: "desc" },
    });
    if (
      lastChange &&
      Date.now() - lastChange.changedAt.getTime() <
        USERNAME_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1_000
    ) {
      throw new BadRequestException({
        code: "auth.username_cooldown",
        message: "Kullanıcı adını 30 günde yalnızca bir kez değiştirebilirsin.",
      });
    }

    if (isReservedUsername(username)) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı ayrılmış.",
      });
    }

    const existing = await this.prisma.user.findUnique({ where: { usernameNormalized } });
    if (existing) {
      throw new ConflictException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı alınmış.",
      });
    }

    const history = await this.prisma.usernameHistory.findUnique({
      where: { usernameNormalized },
    });
    if (history && history.reservedUntil > new Date()) {
      throw new ConflictException({
        code: AUTH_ERROR_CODES.usernameTaken,
        message: "Bu kullanıcı adı kısa süreliğine ayrıldı.",
      });
    }

    const now = new Date();
    const reservedUntil = new Date(
      now.getTime() + USERNAME_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1_000,
    );
    await this.prisma.$transaction(async (tx) => {
      await tx.usernameHistory.upsert({
        where: { usernameNormalized: user.usernameNormalized },
        create: {
          id: uuidv7(),
          userId: user.id,
          username: user.username,
          usernameNormalized: user.usernameNormalized,
          reservedUntil,
        },
        update: { userId: user.id, username: user.username, reservedUntil, changedAt: now },
      });
      await tx.user.update({
        where: { id: user.id },
        data: {
          username,
          usernameNormalized,
          // displayName is an independent profile field; only follow the
          // username while it is still the default.
          ...(user.displayName === user.username ? { displayName: username } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: user.id,
          action: "auth.username.changed",
          targetType: "user",
          targetId: user.id,
          ipHash: this.hashIp(context.ip),
          requestId: context.requestId,
        },
      });
    });

    return { status: "ok", message: "username_changed" };
  }

  async exportData(
    auth: RequestAuth,
    input: AccountPasswordRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user?.passwordHash || !(await this.passwords.verify(user.passwordHash, input.password))) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "Şifre hatalı.",
      });
    }

    const limit = await this.rateLimiter.consume(`export:${user.id}`, 3, 86_400);
    if (!limit.allowed) {
      throw new HttpException(
        {
          code: AUTH_ERROR_CODES.rateLimited,
          message: "Günde en fazla 3 veri kopyası isteyebilirsin.",
        },
        429,
      );
    }

    const [sessions, consents] = await Promise.all([
      this.prisma.session.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          createdAt: true,
          lastUsedAt: true,
          expiresAt: true,
          revokedAt: true,
          userAgentSummary: true,
        },
      }),
      this.prisma.userConsent.findMany({ where: { userId: user.id } }),
    ]);

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        publicId: user.publicId,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        username: user.username,
        displayName: user.displayName,
        birthDate: user.birthDate,
        locale: user.locale,
        timezone: user.timezone,
        status: user.status,
        trustLevel: user.trustLevel,
        reputation: user.reputation,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      sessions,
      consents,
    };

    await this.mail.sendDataExport(
      user.email,
      user.displayName,
      this.toLocale(user.locale),
      JSON.stringify(exportPayload, null, 2),
    );
    await this.audit.write({
      actorId: user.id,
      action: "auth.data.exported",
      targetType: "user",
      targetId: user.id,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });
    return { status: "ok", message: "export_sent" };
  }

  async requestDeletion(
    auth: RequestAuth,
    input: AccountDeleteRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user?.passwordHash || !(await this.passwords.verify(user.passwordHash, input.password))) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.invalidCredentials,
        message: "Şifre hatalı.",
      });
    }

    const deletionRequestedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { status: "pending_deletion", deletionRequestedAt },
      });
      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: user.id,
          action: "auth.deletion.requested",
          targetType: "user",
          targetId: user.id,
          ipHash: this.hashIp(context.ip),
          requestId: context.requestId,
        },
      });
    });

    await this.mail.sendAccountDeletionScheduled(
      user.email,
      user.displayName,
      this.toLocale(user.locale),
    );
    return { status: "ok", message: "deletion_scheduled" };
  }

  async logout(auth: RequestAuth, context: RequestContext): Promise<void> {
    await this.sessions.revokeByToken(auth.token);
    await this.audit.write({
      actorId: auth.user.id,
      action: "auth.logout",
      targetType: "session",
      targetId: auth.sessionId,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });
  }

  async verifyEmail(input: VerifyEmailRequest, context: RequestContext): Promise<SimpleStatus> {
    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
      include: { user: true },
    });
    if (!token || token.type !== "email_verify" || token.usedAt || token.expiresAt <= new Date()) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.tokenInvalid,
        message: "Doğrulama bağlantısı geçersiz veya süresi dolmuş.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await tx.user.update({
        where: { id: token.userId },
        data: { emailVerifiedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: token.userId,
          action: "auth.email.verified",
          targetType: "user",
          targetId: token.userId,
          ipHash: this.hashIp(context.ip),
          requestId: context.requestId,
        },
      });
    });

    await this.mail.sendWelcome(
      token.user.email,
      token.user.displayName,
      this.toLocale(token.user.locale),
    );
    await this.reputation.award(token.userId, "welcome");
    return { status: "ok", message: "email_verified" };
  }

  async resendVerification(auth: RequestAuth, context: RequestContext): Promise<SimpleStatus> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user) throw new UnauthorizedException({ code: AUTH_ERROR_CODES.unauthenticated });
    if (user.emailVerifiedAt) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.alreadyVerified,
        message: "E-posta adresin zaten doğrulanmış.",
      });
    }

    const limit = await this.rateLimiter.consume(`verify-resend:${user.id}`, 3, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok sık doğrulama e-postası istedin." },
        429,
      );
    }

    const token = generateToken();
    await this.prisma.authToken.create({
      data: {
        id: uuidv7(),
        userId: user.id,
        type: "email_verify",
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_SECONDS * 1_000),
      },
    });
    await this.mail.sendVerification(
      user.email,
      user.displayName,
      this.toLocale(user.locale),
      token,
    );
    await this.audit.write({
      actorId: user.id,
      action: "auth.email.resend",
      targetType: "user",
      targetId: user.id,
      ipHash: this.hashIp(context.ip),
      requestId: context.requestId,
    });
    return { status: "ok", message: "verification_sent" };
  }

  async forgotPassword(
    input: ForgotPasswordRequest,
    context: RequestContext,
  ): Promise<SimpleStatus> {
    const email = normalizeEmail(input.email);
    const emailHash = hashIdentifier(email, this.config.ipHashSalt);
    const ipHash = this.hashIp(context.ip);

    const accountLimit = await this.rateLimiter.consume(`reset:account:${emailHash}`, 3, 3_600);
    const ipLimit = await this.rateLimiter.consume(`reset:ip:${ipHash}`, 10, 3_600);
    if (!accountLimit.allowed || !ipLimit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla şifre sıfırlama denemesi." },
        429,
      );
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.status === "active") {
      const token = generateToken();
      await this.prisma.authToken.create({
        data: {
          id: uuidv7(),
          userId: user.id,
          type: "password_reset",
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_SECONDS * 1_000),
        },
      });
      await this.mail.sendPasswordReset(
        user.email,
        user.displayName,
        this.toLocale(user.locale),
        token,
      );
    }

    // Always the same body and status, whether or not the account exists.
    return { status: "ok", message: "reset_email_sent" };
  }

  async resetPassword(input: ResetPasswordRequest, context: RequestContext): Promise<AuthResult> {
    const ipHash = this.hashIp(context.ip);
    const limit = await this.rateLimiter.consume(`reset:submit:${ipHash}`, 5, 900);
    if (!limit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla deneme. Biraz bekle." },
        429,
      );
    }

    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
      include: { user: { include: { role: { select: { key: true } } } } },
    });
    if (
      !token ||
      token.type !== "password_reset" ||
      token.usedAt ||
      token.expiresAt <= new Date() ||
      token.user.status !== "active"
    ) {
      throw new BadRequestException({
        code: AUTH_ERROR_CODES.tokenInvalid,
        message: "Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.",
      });
    }

    if (await this.breach.isBreached(input.password)) {
      throw new BadRequestException({
        code: "auth.password_breached",
        message: "Bu şifre bilinen bir veri sızıntısında göründü. Başka bir şifre seç.",
      });
    }

    const passwordHash = await this.passwords.hash(input.password);
    await this.prisma.$transaction(async (tx) => {
      await tx.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await tx.user.update({
        where: { id: token.userId },
        data: { passwordHash, mustChangePassword: false },
      });
      await tx.session.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: token.userId,
          action: "auth.password.reset",
          targetType: "user",
          targetId: token.userId,
          ipHash,
          requestId: context.requestId,
        },
      });
    });

    await this.mail.sendPasswordChanged(
      token.user.email,
      token.user.displayName,
      this.toLocale(token.user.locale),
    );

    const session = await this.sessions.createSession(
      token.userId,
      this.sessionContext(context),
      false,
    );
    return {
      kind: "success",
      user: this.toUserSummary(token.user),
      csrfToken: session.csrfToken,
      token: session.token,
      rememberMe: false,
      verificationRequired: token.user.emailVerifiedAt === null,
    };
  }

  async listSessions(auth: RequestAuth): Promise<MeSessionsResponse> {
    return { sessions: await this.sessions.listForUser(auth.user.id, auth.token) };
  }

  async revokeSession(auth: RequestAuth, sessionId: string): Promise<boolean> {
    const revoked = await this.sessions.revokeOne(auth.user.id, sessionId);
    if (revoked) {
      await this.audit.write({
        actorId: auth.user.id,
        action: "auth.session.revoked",
        targetType: "session",
        targetId: sessionId,
      });
    }
    return revoked;
  }

  async revokeOthers(auth: RequestAuth): Promise<void> {
    await this.sessions.revokeOthers(auth.user.id, auth.sessionId);
    await this.audit.write({
      actorId: auth.user.id,
      action: "auth.sessions.revoked_others",
      targetType: "user",
      targetId: auth.user.id,
    });
  }

  async checkUsername(
    query: CheckUsernameQuery,
    context: RequestContext,
  ): Promise<{ available: boolean; reason?: string }> {
    const ipHash = this.hashIp(context.ip);
    const limit = await this.rateLimiter.consume(`username:${ipHash}`, 30, 60);
    if (!limit.allowed) {
      throw new HttpException(
        { code: AUTH_ERROR_CODES.rateLimited, message: "Çok fazla sorgu." },
        429,
      );
    }

    const usernameNormalized = normalizeUsername(query.u);
    if (isReservedUsername(query.u)) {
      return { available: false, reason: "reserved" };
    }
    const existing = await this.prisma.user.findUnique({ where: { usernameNormalized } });
    if (existing) return { available: false, reason: "taken" };
    const history = await this.prisma.usernameHistory.findUnique({
      where: { usernameNormalized },
    });
    if (history && history.reservedUntil > new Date()) {
      return { available: false, reason: "reserved" };
    }
    return { available: true };
  }

  private async recordLoginAttempt(
    userId: string | undefined,
    identifierHash: string,
    ipHash: string,
    success: boolean,
    reason: string,
  ): Promise<void> {
    await this.prisma.loginAttempt.create({
      data: {
        id: uuidv7(),
        userId,
        identifierHash,
        ipHash,
        success,
        reason,
      },
    });
  }

  private sessionContext(context: RequestContext): SessionContext {
    return {
      ipHash: this.hashIp(context.ip),
      userAgentSummary: context.userAgent,
      requestId: context.requestId,
    };
  }

  private hashIp(ip: string): string {
    return hashIdentifier(ip, this.config.ipHashSalt);
  }

  private async cancelDeletion(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== "pending_deletion") return;

    await this.prisma.user.update({
      where: { id: userId },
      data: { status: "active", deletionRequestedAt: null },
    });
    await this.prisma.auditLog.create({
      data: {
        id: uuidv7(),
        actorId: userId,
        action: "auth.deletion.cancelled",
        targetType: "user",
        targetId: userId,
      },
    });
    await this.mail.sendAccountDeletionCancelled(
      user.email,
      user.displayName,
      this.toLocale(user.locale),
    );
  }

  private generateUniquePublicId(): string {
    // 10 base36 characters ≈ 52 bits. A collision would surface as a unique
    // constraint error; retrying is deferred to the extremely unlikely case.
    return generatePublicId();
  }

  private toLocale(locale: string): Locale {
    return locale === "en" ? "en" : "tr";
  }

  private toUserSummary(user: UserWithRole): UserSummary {
    return {
      id: user.id,
      publicId: user.publicId,
      username: user.username,
      displayName: user.displayName,
      emailVerified: user.emailVerifiedAt !== null,
      role: user.role.key,
      locale: this.toLocale(user.locale),
      trustLevel: user.trustLevel,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
