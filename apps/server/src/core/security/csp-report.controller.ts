import { Body, Controller, HttpCode, Logger, Post } from "@nestjs/common";
import { Public } from "./auth.decorators.js";

/**
 * Temporary collector for CSP Report-Only violations. It intentionally does
 * not trust or echo the payload. Phase 7 moves reports into structured
 * observability and adds rate limiting.
 */
@Public()
@Controller("csp-report")
export class CspReportController {
  private readonly logger = new Logger(CspReportController.name);

  @Post()
  @HttpCode(204)
  report(@Body() body: unknown): void {
    let documentUri = "unknown";
    let directive = "unknown";

    if (body && typeof body === "object") {
      const record = body as Record<string, unknown>;
      const report = record["csp-report"];
      if (report && typeof report === "object") {
        const fields = report as Record<string, unknown>;
        if (typeof fields["document-uri"] === "string") {
          documentUri = fields["document-uri"].slice(0, 300);
        }
        if (typeof fields["violated-directive"] === "string") {
          directive = fields["violated-directive"].slice(0, 120);
        }
      }
    }

    this.logger.warn(`CSP violation: ${directive} on ${documentUri}`);
  }
}
