import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import {
  CheckUsernameQuerySchema,
  EmailChangeConfirmRequestSchema,
  EmailChangeRequestSchema,
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  MfaCodeRequestSchema,
  MfaDisableRequestSchema,
  PasswordChangeRequestSchema,
  RegisterRequestSchema,
  ResetPasswordRequestSchema,
  UsernameChangeRequestSchema,
  VerifyEmailRequestSchema,
  AccountDeleteRequestSchema,
  AccountPasswordRequestSchema,
  type AccountDeleteRequest,
  type AccountPasswordRequest,
  type AuthSuccess,
  type CheckUsernameQuery,
  type EmailChangeConfirmRequest,
  type EmailChangeRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type MfaCodeRequest,
  type MfaDisableRequest,
  type MfaEnableResponse,
  type MfaRequiredResponse,
  type MfaSetupResponse,
  type MfaStatusResponse,
  type MeSessionsResponse,
  type PasswordChangeRequest,
  type RegisterRequest,
  type ResetPasswordRequest,
  type SessionResponse,
  type SimpleStatus,
  type UsernameChangeRequest,
  type VerifyEmailRequest,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import {
  MfaPendingAllowed,
  PasswordChangePendingAllowed,
  Public,
  RequirePermission,
} from "../../core/security/auth.decorators.js";
import { MfaService } from "../../core/security/mfa.service.js";
import { AuthService, type AuthResult, type RequestContext } from "./auth.service.js";
import { SessionService } from "./session.service.js";

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly mfa: MfaService,
  ) {}

  @Public()
  @Post("auth/register")
  @HttpCode(200)
  register(
    @Body(new ZodValidationPipe(RegisterRequestSchema)) input: RegisterRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.register(input, this.context(request));
  }

  @Public()
  @Post("auth/login")
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(LoginRequestSchema)) input: LoginRequest,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthSuccess | MfaRequiredResponse> {
    const result = await this.auth.login(
      input,
      this.context(request),
      this.sessions.readSessionToken(request) ?? undefined,
    );
    this.sessions.setCookies(reply, result.token, result.rememberMe);
    if (result.kind === "mfa") {
      return { mfaRequired: true, csrfToken: result.csrfToken };
    }
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      verificationRequired: result.verificationRequired,
    };
  }

  @RequirePermission("session:revoke")
  @MfaPendingAllowed()
  @Post("auth/mfa/verify")
  @HttpCode(200)
  async verifyMfa(
    @Body(new ZodValidationPipe(MfaCodeRequestSchema)) input: MfaCodeRequest,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthSuccess> {
    if (!request.auth) {
      throw new UnauthorizedException({
        code: "auth.unauthenticated",
        message: "Oturum bulunamadı.",
      });
    }
    const result = (await this.auth.completeMfa(
      request.auth,
      input.code,
      this.context(request),
    )) as Extract<AuthResult, { kind: "success" }>;
    this.sessions.setCookies(reply, result.token, result.rememberMe);
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      verificationRequired: result.verificationRequired,
    };
  }

  @RequirePermission("session:revoke")
  @MfaPendingAllowed()
  @Post("auth/logout")
  @HttpCode(204)
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    if (request.auth) {
      await this.auth.logout(request.auth, this.context(request));
    }
    this.sessions.clearCookies(reply);
  }

  @Public()
  @Get("auth/session")
  async session(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<SessionResponse> {
    const result = await this.auth.getSession(request.auth);
    if (result.user && result.csrfToken && !this.sessions.readCsrfCookie(request)) {
      this.sessions.setCsrfCookie(reply, result.csrfToken, true);
    }
    return result;
  }

  @Public()
  @Post("auth/email/verify")
  @HttpCode(200)
  verifyEmail(
    @Body(new ZodValidationPipe(VerifyEmailRequestSchema)) input: VerifyEmailRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.verifyEmail(input, this.context(request));
  }

  @RequirePermission("user:update")
  @Post("auth/email/resend")
  @HttpCode(200)
  resendVerification(@Req() request: FastifyRequest): Promise<SimpleStatus> {
    return this.auth.resendVerification(request.auth!, this.context(request));
  }

  @Public()
  @Post("auth/password/forgot")
  @HttpCode(200)
  forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordRequestSchema)) input: ForgotPasswordRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.forgotPassword(input, this.context(request));
  }

  @Public()
  @Post("auth/password/reset")
  @HttpCode(200)
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordRequestSchema)) input: ResetPasswordRequest,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthSuccess> {
    const result = (await this.auth.resetPassword(input, this.context(request))) as Extract<
      AuthResult,
      { kind: "success" }
    >;
    this.sessions.setCookies(reply, result.token, result.rememberMe);
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      verificationRequired: result.verificationRequired,
    };
  }

  @Public()
  @Get("users/check-username")
  checkUsername(
    @Query(new ZodValidationPipe(CheckUsernameQuerySchema)) query: CheckUsernameQuery,
    @Req() request: FastifyRequest,
  ): Promise<{ available: boolean; reason?: string }> {
    return this.auth.checkUsername(query, this.context(request));
  }

  @RequirePermission("session:read")
  @PasswordChangePendingAllowed()
  @Get("me/sessions")
  listSessions(@Req() request: FastifyRequest): Promise<MeSessionsResponse> {
    return this.auth.listSessions(request.auth!);
  }

  @RequirePermission("session:revoke")
  @Delete("me/sessions/:id")
  @HttpCode(204)
  async revokeSession(
    @Param("id") sessionId: string,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.auth.revokeSession(request.auth!, sessionId);
  }

  @RequirePermission("session:revoke")
  @Delete("me/sessions")
  @HttpCode(204)
  async revokeOtherSessions(@Req() request: FastifyRequest): Promise<void> {
    await this.auth.revokeOthers(request.auth!);
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Get("me/mfa")
  mfaStatus(@Req() request: FastifyRequest): Promise<MfaStatusResponse> {
    return this.mfa.status(request.auth!.user.id);
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Post("me/mfa/totp/setup")
  @HttpCode(200)
  mfaSetup(@Req() request: FastifyRequest): Promise<MfaSetupResponse> {
    return this.mfa.setup(request.auth!.user.id);
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Post("me/mfa/totp/enable")
  @HttpCode(200)
  async mfaEnable(
    @Body(new ZodValidationPipe(MfaCodeRequestSchema)) input: MfaCodeRequest,
    @Req() request: FastifyRequest,
  ): Promise<MfaEnableResponse> {
    return { recoveryCodes: await this.mfa.enable(request.auth!.user.id, input.code) };
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Delete("me/mfa/totp")
  @HttpCode(204)
  async mfaDisable(
    @Body(new ZodValidationPipe(MfaDisableRequestSchema)) input: MfaDisableRequest,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.mfa.disable(request.auth!.user.id, input.password);
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Post("me/mfa/recovery-codes")
  @HttpCode(200)
  async regenerateRecoveryCodes(
    @Body(new ZodValidationPipe(MfaCodeRequestSchema)) input: MfaCodeRequest,
    @Req() request: FastifyRequest,
  ): Promise<MfaEnableResponse> {
    return {
      recoveryCodes: await this.mfa.regenerateRecoveryCodes(request.auth!.user.id, input.code),
    };
  }

  @RequirePermission("user:update")
  @PasswordChangePendingAllowed()
  @Post("me/password/change")
  changePassword(
    @Body(new ZodValidationPipe(PasswordChangeRequestSchema)) input: PasswordChangeRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.changePassword(request.auth!, input, this.context(request));
  }

  @Public()
  @Post("auth/email/change/confirm")
  @HttpCode(200)
  confirmEmailChange(
    @Body(new ZodValidationPipe(EmailChangeConfirmRequestSchema))
    input: EmailChangeConfirmRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.confirmEmailChange(input, this.context(request));
  }

  @RequirePermission("user:update")
  @Post("me/email/change")
  @HttpCode(200)
  requestEmailChange(
    @Body(new ZodValidationPipe(EmailChangeRequestSchema)) input: EmailChangeRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.requestEmailChange(request.auth!, input, this.context(request));
  }

  @RequirePermission("user:update")
  @Post("me/username/change")
  @HttpCode(200)
  changeUsername(
    @Body(new ZodValidationPipe(UsernameChangeRequestSchema)) input: UsernameChangeRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.changeUsername(request.auth!, input, this.context(request));
  }

  @RequirePermission("user:update")
  @Post("me/export")
  @HttpCode(200)
  exportData(
    @Body(new ZodValidationPipe(AccountPasswordRequestSchema)) input: AccountPasswordRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.exportData(request.auth!, input, this.context(request));
  }

  @RequirePermission("user:update")
  @Post("me/delete")
  @HttpCode(200)
  requestDeletion(
    @Body(new ZodValidationPipe(AccountDeleteRequestSchema)) input: AccountDeleteRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.auth.requestDeletion(request.auth!, input, this.context(request));
  }

  private context(request: FastifyRequest): RequestContext {
    return {
      ip: request.ip,
      userAgent: request.headers["user-agent"] ?? "unknown",
      requestId: request.id,
    };
  }
}
