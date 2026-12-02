import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { AUTH_ERROR_CODES } from "@netmekan/contracts";
import { PolicyService } from "./policy.service.js";
import { IS_PUBLIC_KEY, PERMISSION_KEY } from "./auth.decorators.js";
import { SessionService } from "../../modules/auth/session.service.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly policy: PolicyService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    request.auth = (await this.sessions.loadFromRequest(request)) ?? undefined;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    if (!request.auth) {
      throw new UnauthorizedException({
        code: AUTH_ERROR_CODES.unauthenticated,
        message: "Oturum açman gerekiyor.",
      });
    }

    const permission = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (permission && !(await this.policy.can(request.auth.user.roleId, permission))) {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.forbidden,
        message: "Bu işlem için yetkin yok.",
      });
    }

    return true;
  }
}
