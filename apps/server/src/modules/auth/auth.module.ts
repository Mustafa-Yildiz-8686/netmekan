import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SecurityModule } from "../../core/security/security.module.js";
import { AuthGuard } from "../../core/security/auth.guard.js";
import { CsrfGuard } from "../../core/security/csrf.guard.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { SessionService } from "./session.service.js";

@Module({
  imports: [SecurityModule],
  controllers: [AuthController],
  providers: [
    SessionService,
    AuthService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
  ],
  exports: [SessionService, AuthService],
})
export class AuthModule {}
