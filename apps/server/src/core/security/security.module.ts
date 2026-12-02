import { Global, Module } from "@nestjs/common";
import { AuditService } from "./audit.service.js";
import { BreachService } from "./breach.service.js";
import { CaptchaService } from "./captcha.service.js";
import { CspReportController } from "./csp-report.controller.js";
import { EncryptionService } from "./encryption.service.js";
import { MfaService } from "./mfa.service.js";
import { PasswordService } from "./password.service.js";
import { PolicyService } from "./policy.service.js";
import { RateLimitService } from "./rate-limit.service.js";

@Global()
@Module({
  controllers: [CspReportController],
  providers: [
    AuditService,
    BreachService,
    CaptchaService,
    EncryptionService,
    MfaService,
    PasswordService,
    PolicyService,
    RateLimitService,
  ],
  exports: [
    AuditService,
    BreachService,
    CaptchaService,
    EncryptionService,
    MfaService,
    PasswordService,
    PolicyService,
    RateLimitService,
  ],
})
export class SecurityModule {}
