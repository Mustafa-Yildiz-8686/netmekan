import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  type LoggerService,
} from "@nestjs/common";
import type { ProblemDetails } from "@netmekan/contracts";

interface RequestLike {
  url?: string;
  id?: string;
}

interface ResponseLike {
  status(code: number): ResponseLike;
  send(body: unknown): void;
  headersSent?: boolean;
}

function titleFor(status: number): string {
  // status comes from HttpException, not from user input.
  // eslint-disable-next-line security/detect-object-injection
  const key = HttpStatus[status];
  if (typeof key !== "string") return "Error";
  return key
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * RFC 9457 Problem Details for every error. Stable machine-readable `code`
 * values will be added by feature modules as they appear.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<RequestLike>();
    const response = ctx.getResponse<ResponseLike>();

    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const isServerError = status >= 500;

    let detail = "An unexpected error occurred.";
    let code: string | undefined;

    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === "string") {
        detail = payload;
      } else if (payload && typeof payload === "object") {
        const record = payload as Record<string, unknown>;
        if (typeof record.message === "string") detail = record.message;
        else if (Array.isArray(record.message)) detail = record.message.join("; ");
        if (typeof record.code === "string") code = record.code;
      }
    }

    if (isServerError) {
      this.logger.error(
        exception instanceof Error ? exception.message : "Unknown server error",
        exception instanceof Error ? exception.stack : undefined,
      );
      detail = "An unexpected error occurred. Please try again later.";
    }

    const body: ProblemDetails = {
      type: "about:blank",
      title: titleFor(status),
      status,
      detail,
      instance: request.url,
      code,
      requestId: request.id,
    };

    if (response.headersSent) return;
    response.status(status).send(body);
  }
}
