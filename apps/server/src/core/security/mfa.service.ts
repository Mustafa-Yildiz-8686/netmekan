import { ConflictException, Injectable } from "@nestjs/common";
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import { randomBytes } from "node:crypto";
import { uuidv7 } from "../../common/uuid.js";
import { MailService } from "../mail/mail.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { hashToken } from "./crypto.util.js";
import { EncryptionService } from "./encryption.service.js";
import { PasswordService } from "./password.service.js";

const ISSUER = "netmekan";
const PERIOD_SECONDS = 30;
const RECOVERY_CODE_COUNT = 10;

export interface MfaSetup {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
}

@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
  ) {}

  async setup(userId: string): Promise<MfaSetup> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ConflictException("User not found");

    const existing = await this.prisma.mfaTotp.findUnique({ where: { userId } });
    if (existing?.enabledAt) {
      throw new ConflictException({
        code: "mfa.already_enabled",
        message: "İki adımlı doğrulama zaten açık.",
      });
    }

    const secret = generateSecret();
    await this.prisma.mfaTotp.upsert({
      where: { userId },
      create: {
        userId,
        secretEncrypted: this.encryption.encrypt(secret),
      },
      update: {
        secretEncrypted: this.encryption.encrypt(secret),
        enabledAt: null,
        lastUsedStep: null,
      },
    });

    const otpauthUrl = generateURI({
      issuer: ISSUER,
      label: user.username,
      secret,
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    return { secret, otpauthUrl, qrDataUrl };
  }

  async enable(userId: string, code: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const row = await this.prisma.mfaTotp.findUnique({ where: { userId } });
    if (!row)
      throw new ConflictException({ code: "mfa.not_setup", message: "Önce kurulumu başlat." });
    if (row.enabledAt) {
      throw new ConflictException({ code: "mfa.already_enabled", message: "Zaten açık." });
    }

    const result = await this.verifyTotp(this.encryption.decrypt(row.secretEncrypted), code);
    if (!result.valid) {
      throw new ConflictException({ code: "mfa.invalid_code", message: "Kod geçersiz." });
    }

    const recoveryCodes = this.generateRecoveryCodes();
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaTotp.update({
        where: { userId },
        data: {
          enabledAt: new Date(),
          lastUsedStep:
            (result as { timeStep?: number }).timeStep ??
            Math.floor(Date.now() / 1000 / PERIOD_SECONDS),
        },
      });
      await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
      await tx.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((codeValue) => ({
          id: uuidv7(),
          userId,
          codeHash: hashToken(this.normalizeRecoveryCode(codeValue)),
        })),
      });
    });

    if (user) {
      await this.mail.sendMfaChanged(
        user.email,
        user.displayName,
        user.locale === "en" ? "en" : "tr",
        true,
      );
    }

    return recoveryCodes;
  }

  async status(userId: string): Promise<{ enabled: boolean; recoveryCodesRemaining: number }> {
    const row = await this.prisma.mfaTotp.findUnique({ where: { userId } });
    if (!row?.enabledAt) return { enabled: false, recoveryCodesRemaining: 0 };
    const remaining = await this.prisma.mfaRecoveryCode.count({
      where: { userId, usedAt: null },
    });
    return { enabled: true, recoveryCodesRemaining: remaining };
  }

  async verifyLogin(userId: string, code: string): Promise<boolean> {
    const row = await this.prisma.mfaTotp.findUnique({ where: { userId } });
    if (!row?.enabledAt) return false;

    const secret = this.encryption.decrypt(row.secretEncrypted);
    const totp = await this.verifyTotp(secret, code, row.lastUsedStep ?? undefined);
    if (totp.valid) {
      await this.prisma.mfaTotp.update({
        where: { userId },
        data: {
          lastUsedStep:
            (totp as { timeStep?: number }).timeStep ??
            Math.floor(Date.now() / 1000 / PERIOD_SECONDS),
        },
      });
      return true;
    }

    const normalized = this.normalizeRecoveryCode(code);
    if (!normalized) return false;
    const recovery = await this.prisma.mfaRecoveryCode.findFirst({
      where: {
        userId,
        codeHash: hashToken(normalized),
        usedAt: null,
      },
    });
    if (!recovery) return false;
    await this.prisma.mfaRecoveryCode.update({
      where: { id: recovery.id },
      data: { usedAt: new Date() },
    });
    return true;
  }

  async disable(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash || !(await this.passwords.verify(user.passwordHash, password))) {
      throw new ConflictException({ code: "auth.invalid_credentials", message: "Şifre hatalı." });
    }
    await this.prisma.$transaction([
      this.prisma.mfaTotp.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
    ]);

    await this.mail.sendMfaChanged(
      user.email,
      user.displayName,
      user.locale === "en" ? "en" : "tr",
      false,
    );
  }

  async regenerateRecoveryCodes(userId: string, code: string): Promise<string[]> {
    const row = await this.prisma.mfaTotp.findUnique({ where: { userId } });
    if (!row?.enabledAt) {
      throw new ConflictException({ code: "mfa.not_enabled", message: "Önce 2FA'yı aç." });
    }
    const secret = this.encryption.decrypt(row.secretEncrypted);
    const result = await this.verifyTotp(secret, code, row.lastUsedStep ?? undefined);
    if (!result.valid) {
      throw new ConflictException({ code: "mfa.invalid_code", message: "Kod geçersiz." });
    }
    await this.prisma.mfaTotp.update({
      where: { userId },
      data: {
        lastUsedStep:
          (result as { timeStep?: number }).timeStep ??
          Math.floor(Date.now() / 1000 / PERIOD_SECONDS),
      },
    });
    const recoveryCodes = this.generateRecoveryCodes();
    await this.prisma.$transaction([
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((codeValue) => ({
          id: uuidv7(),
          userId,
          codeHash: hashToken(this.normalizeRecoveryCode(codeValue)),
        })),
      }),
    ]);
    return recoveryCodes;
  }

  private async verifyTotp(
    secret: string,
    code: string,
    afterTimeStep?: number,
  ): Promise<{ valid: boolean; timeStep?: number }> {
    // otplib throws on malformed input (e.g. a recovery code); treat as a
    // failed TOTP attempt so the recovery-code path can run instead.
    if (!/^\d{6}$/.test(code.trim())) return { valid: false };
    try {
      const result = await verify({
        secret,
        token: code.trim(),
        epochTolerance: PERIOD_SECONDS,
        afterTimeStep,
      });
      return result.valid
        ? { valid: true, timeStep: (result as { timeStep?: number }).timeStep }
        : { valid: false };
    } catch {
      return { valid: false };
    }
  }

  private generateRecoveryCodes(): string[] {
    return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
      const raw = randomBytes(5).toString("hex").toUpperCase();
      return `${raw.slice(0, 5)}-${raw.slice(5)}`;
    });
  }

  private normalizeRecoveryCode(code: string): string {
    return code.replaceAll("-", "").replaceAll(" ", "").toUpperCase();
  }
}
