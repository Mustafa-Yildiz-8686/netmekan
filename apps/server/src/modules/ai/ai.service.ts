import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Injectable,
} from "@nestjs/common";
import type {
  AiCredentialInput,
  AiCredentialView,
  AskBot,
  BotInput,
  BotReply,
  BotView,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { SafeHttpClient } from "../../core/http/safe-http.client.js";
import { EncryptionService } from "../../core/security/encryption.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly http: SafeHttpClient,
    private readonly encryption: EncryptionService,
  ) {}

  async credentials(userId: string): Promise<AiCredentialView[]> {
    const credentials = await this.prisma.aiCredential.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return credentials.map((credential) => ({
      id: credential.id,
      provider: credential.provider,
      label: credential.label,
      modelName: credential.modelName,
      tokensUsed: credential.tokensUsed,
      monthlyTokenBudget: credential.monthlyTokenBudget,
      lastUsedAt: credential.lastUsedAt?.toISOString() ?? null,
    }));
  }

  async addCredential(auth: RequestAuth, input: AiCredentialInput): Promise<AiCredentialView> {
    if (auth.user.trustLevel < 2) throw new ForbiddenException({ code: "ai.trust" });
    if (input.provider === "openai_compatible" && !input.baseUrl) {
      throw new BadRequestException({ code: "ai.base_url_required" });
    }
    const credential = await this.prisma.aiCredential.create({
      data: {
        id: uuidv7(),
        userId: auth.user.id,
        provider: input.provider,
        label: input.label,
        keyEncrypted: this.encryption.encrypt(input.key),
        baseUrl: input.baseUrl,
        modelName: input.modelName,
        monthlyTokenBudget: input.monthlyTokenBudget,
      },
    });
    return {
      id: credential.id,
      provider: credential.provider,
      label: credential.label,
      modelName: credential.modelName,
      tokensUsed: 0,
      monthlyTokenBudget: credential.monthlyTokenBudget,
      lastUsedAt: null,
    };
  }

  async bots(auth: RequestAuth): Promise<BotView[]> {
    const bots = await this.prisma.bot.findMany({
      where: { ownerId: auth.user.id },
      include: { botUser: true },
    });
    return bots.map((bot) => this.toBot(bot));
  }

  async createBot(auth: RequestAuth, input: BotInput): Promise<BotView> {
    if (auth.user.trustLevel < 2) throw new ForbiddenException({ code: "ai.trust" });
    if (input.credentialId) {
      const credential = await this.prisma.aiCredential.findUnique({
        where: { id: input.credentialId },
      });
      if (!credential || credential.userId !== auth.user.id) {
        throw new ForbiddenException({ code: "ai.credential_forbidden" });
      }
    }
    const role = await this.prisma.role.findUnique({ where: { key: "member" } });
    if (!role) throw new BadRequestException({ code: "ai.role_missing" });
    const botUserId = uuidv7();
    const botUser = await this.prisma.user.create({
      data: {
        id: botUserId,
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        email: `bot.${input.handle}@bots.local`,
        emailVerifiedAt: new Date(),
        username: input.handle,
        usernameNormalized: input.handle.toLocaleLowerCase("en-US"),
        displayName: input.displayName,
        birthDate: new Date("1990-01-01"),
        locale: "tr",
        roleId: role.id,
        isBot: true,
        botOwnerId: auth.user.id,
        termsVersionAccepted: "2026-12-02",
        privacyVersionAccepted: "2026-12-02",
      },
    });
    const bot = await this.prisma.bot.create({
      data: {
        id: uuidv7(),
        ownerId: auth.user.id,
        userId: botUser.id,
        persona: input.persona,
        credentialId: input.credentialId,
      },
      include: { botUser: true },
    });
    return this.toBot(bot);
  }

  async ask(auth: RequestAuth, botId: string, input: AskBot): Promise<BotReply> {
    const bot = await this.prisma.bot.findUnique({
      where: { id: botId },
      include: { botUser: true, credential: true },
    });
    if (!bot || bot.ownerId !== auth.user.id)
      throw new NotFoundException({ code: "ai.bot_not_found" });
    if (!bot.credential) throw new BadRequestException({ code: "ai.credential_missing" });
    const credential = bot.credential;
    const periodStart = credential.periodStartedAt.getTime();
    const reset = Date.now() - periodStart > 30 * 24 * 60 * 60 * 1_000;
    const used = reset ? 0 : credential.tokensUsed;
    if (used >= credential.monthlyTokenBudget) {
      throw new ForbiddenException({ code: "ai.budget_exhausted" });
    }
    const key = this.encryption.decrypt(credential.keyEncrypted);
    const system = `Sen ${bot.botUser.displayName} adlı bir topluluk botusun. Kişiliğin: ${bot.persona}\nYanıtı Türkçe, kısa ve saygılı yaz.`;
    let text: string;
    if (credential.provider === "anthropic") {
      const response = await this.http.fetch(
        `${credential.baseUrl ?? "https://api.anthropic.com"}/v1/messages`,
        {
          method: "POST",
          timeoutMs: 20_000,
          maxBytes: 256 * 1024,
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: credential.modelName,
            max_tokens: 512,
            system,
            messages: [{ role: "user", content: input.prompt }],
          }),
        },
      );
      if (response.status < 200 || response.status >= 300) {
        throw new BadRequestException({
          code: "ai.provider_error",
          message: `HTTP ${response.status}`,
        });
      }
      const payload = JSON.parse(response.text) as { content?: Array<{ text?: string }> };
      text = payload.content?.map((part) => part.text ?? "").join("") ?? "";
    } else {
      const base = (credential.baseUrl ?? "").replace(/\/$/, "");
      const response = await this.http.fetch(`${base}/chat/completions`, {
        method: "POST",
        timeoutMs: 20_000,
        maxBytes: 256 * 1024,
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: credential.modelName,
          max_tokens: 512,
          messages: [
            { role: "system", content: system },
            { role: "user", content: input.prompt },
          ],
        }),
      });
      if (response.status < 200 || response.status >= 300) {
        throw new BadRequestException({
          code: "ai.provider_error",
          message: `HTTP ${response.status}`,
        });
      }
      const payload = JSON.parse(response.text) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      text = payload.choices?.[0]?.message?.content ?? "";
    }
    if (!text.trim()) throw new BadRequestException({ code: "ai.empty_reply" });
    const tokens = Math.max(1, Math.ceil((input.prompt.length + text.length) / 4));
    await this.prisma.aiCredential.update({
      where: { id: credential.id },
      data: {
        tokensUsed: used + tokens,
        periodStartedAt: reset ? new Date() : credential.periodStartedAt,
        lastUsedAt: new Date(),
      },
    });
    return {
      text: text.slice(0, 4_000),
      tokensUsed: tokens,
      remaining: Math.max(0, credential.monthlyTokenBudget - used - tokens),
    };
  }

  private toBot(bot: {
    id: string;
    persona: string;
    credentialId: string | null;
    botUser: { username: string; displayName: string };
  }): BotView {
    return {
      id: bot.id,
      handle: bot.botUser.username,
      displayName: bot.botUser.displayName,
      persona: bot.persona,
      credentialId: bot.credentialId,
    };
  }
}
