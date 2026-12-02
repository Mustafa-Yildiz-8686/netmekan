import { Injectable, Logger } from "@nestjs/common";
import { messages, type Locale } from "@netmekan/i18n";
import nodemailer, { type Transporter } from "nodemailer";
import { AppConfigService } from "../config/app-config.service.js";

interface TemplateVars {
  username: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function interpolate(template: string, vars: TemplateVars): string {
  return template.replaceAll("{username}", vars.username);
}

function renderHtml(input: {
  heading: string;
  body: string;
  action: string;
  url: string;
  ignore: string;
  footer: string;
}): string {
  return `<!doctype html>
<html lang="tr">
  <body style="margin:0;background:#f4f6f8;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#101828">
    <div style="max-width:560px;margin:0 auto;padding:32px 20px">
      <div style="background:#ffffff;border:1px solid #d0d5dd;border-radius:16px;padding:28px">
        <p style="margin:0 0 8px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#0f766e">netmekan</p>
        <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">${escapeHtml(input.heading)}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#475467">${escapeHtml(input.body)}</p>
        <p style="margin:0 0 24px">
          <a href="${escapeHtml(input.url)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:600">${escapeHtml(input.action)}</a>
        </p>
        <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#475467">${escapeHtml(input.ignore)}</p>
        <p style="margin:0;font-size:12px;color:#667085;word-break:break-all">${escapeHtml(input.url)}</p>
      </div>
      <p style="margin:16px 0 0;text-align:center;font-size:12px;color:#667085">${escapeHtml(input.footer)}</p>
    </div>
  </body>
</html>`;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;

  constructor(private readonly config: AppConfigService) {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = config.env;
    this.transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_SECURE,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS ?? "" } : undefined,
    });
  }

  async sendVerification(
    to: string,
    username: string,
    locale: Locale,
    token: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      locale,
      subject: email.verifySubject,
      heading: email.verifyHeading,
      body: interpolate(email.verifyBody, { username }),
      action: email.verifyAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendPasswordReset(
    to: string,
    username: string,
    locale: Locale,
    token: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      locale,
      subject: email.resetSubject,
      heading: email.resetHeading,
      body: interpolate(email.resetBody, { username }),
      action: email.resetAction,
      url,
      ignore: email.resetIgnore,
      footer: email.footer,
    });
  }

  async sendAccountExists(to: string, username: string, locale: Locale): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/forgot-password`;
    await this.send({
      to,
      locale,
      subject: email.accountExistsSubject,
      heading: email.accountExistsSubject,
      body: interpolate(email.accountExistsBody, { username }),
      action: email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendPasswordChanged(to: string, username: string, locale: Locale): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/login`;
    await this.send({
      to,
      locale,
      subject: email.passwordChangedSubject,
      heading: email.passwordChangedSubject,
      body: interpolate(email.passwordChangedBody, { username }),
      action: email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendWelcome(to: string, username: string, locale: Locale): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}`;
    await this.send({
      to,
      locale,
      subject: email.welcomeSubject,
      heading: email.welcomeSubject,
      body: interpolate(email.welcomeBody, { username }),
      action: email.verifyAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  private async send(input: {
    to: string;
    locale: Locale;
    subject: string;
    heading: string;
    body: string;
    action: string;
    url: string;
    ignore: string;
    footer: string;
  }): Promise<void> {
    const text = `${input.heading}\n\n${input.body}\n\n${input.action}: ${input.url}\n\n${input.ignore}\n\n${input.footer}`;
    try {
      await this.transporter.sendMail({
        from: this.config.env.MAIL_FROM,
        to: input.to,
        subject: input.subject,
        text,
        html: renderHtml(input),
        headers: {
          "X-netmekan-locale": input.locale,
        },
      });
    } catch (error: unknown) {
      // Email failure must not roll back an account creation. The user can
      // request a resend; the error is visible in logs.
      this.logger.error(
        `Email delivery failed (${input.subject}): ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}
