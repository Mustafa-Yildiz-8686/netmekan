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
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import {
  CheckUsernameQuerySchema,
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  ResetPasswordRequestSchema,
  VerifyEmailRequestSchema,
  type AuthSuccess,
  type CheckUsernameQuery,
  type ForgotPasswordRequest,
  type LoginRequest,
  type MeSessionsResponse,
  type RegisterRequest,
  type ResetPasswordRequest,
  type SessionResponse,
  type SimpleStatus,
  type VerifyEmailRequest,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { AuthService, type RequestContext } from "./auth.service.js";
import { SessionService } from "./session.service.js";

type AuthResponseBody = Omit<AuthSuccess, never>;

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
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
  ): Promise<AuthResponseBody> {
    const result = await this.auth.login(
      input,
      this.context(request),
      this.sessions.readSessionToken(request) ?? undefined,
    );
    this.sessions.setCookies(reply, result.token, result.rememberMe);
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      verificationRequired: result.verificationRequired,
    };
  }

  @RequirePermission("session:revoke")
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
  ): Promise<AuthResponseBody> {
    const result = await this.auth.resetPassword(input, this.context(request));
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

  private context(request: FastifyRequest): RequestContext {
    return {
      ip: request.ip,
      userAgent: request.headers["user-agent"] ?? "unknown",
      requestId: request.id,
    };
  }
}
