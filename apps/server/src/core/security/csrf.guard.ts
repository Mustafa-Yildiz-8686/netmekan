import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { AUTH_ERROR_CODES } from "@netmekan/contracts";
import { AppConfigService } from "../config/app-config.service.js";
import { IS_PUBLIC_KEY } from "./auth.decorators.js";
import { safeEqual } from "./crypto.util.js";
import { SessionService } from "../../modules/auth/session.service.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfigService,
    private readonly sessions: SessionService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    if (SAFE_METHODS.has(request.method)) return true;

    this.checkOrigin(request);

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Login/register/forgot/reset/verify have no session yet; Origin is enough.
    if (isPublic && !request.auth) return true;

    if (!request.auth) {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.unauthenticated,
        message: "Oturum açman gerekiyor.",
      });
    }

    const header = request.headers["x-csrf-token"];
    const headerToken = Array.isArray(header) ? header[0] : header;
    const cookieToken = this.sessions.readCsrfCookie(request);
    const expected = request.auth.csrfToken;

    if (
      !headerToken ||
      !cookieToken ||
      !safeEqual(headerToken, cookieToken) ||
      !safeEqual(headerToken, expected)
    ) {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.csrfFailed,
        message: "Form oturumu doğrulanamadı. Sayfayı yenileyip tekrar dene.",
      });
    }

    return true;
  }

  private checkOrigin(request: FastifyRequest): void {
    const origin = request.headers.origin;
    if (origin && origin !== this.config.appUrl) {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.originRejected,
        message: "İstek kaynağı doğrulanamadı.",
      });
    }

    const site = request.headers["sec-fetch-site"];
    if (site === "cross-site" || site === "same-site") {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.originRejected,
        message: "İstek kaynağı doğrulanamadı.",
      });
    }
  }
}
