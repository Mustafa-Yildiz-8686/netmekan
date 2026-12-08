import { Injectable, Logger } from "@nestjs/common";
import { messages, type Locale } from "@netmekan/i18n";
import nodemailer, { type Transporter } from "nodemailer";
import { AppConfigService } from "../config/app-config.service.js";

interface TemplateVars {
  [key: string]: string;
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
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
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

  async sendNewsletterConfirmation(
    to: string,
    locale: Locale,
    token: string,
    unsubscribeToken: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/newsletter/confirm?token=${encodeURIComponent(token)}`;
    const unsubscribe = `${this.config.appUrl}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    await this.send({
      to,
      locale,
      subject: email.newsletterConfirmSubject,
      heading: email.newsletterConfirmHeading,
      body: interpolate(email.newsletterConfirmBody, { unsubscribe }),
      action: email.newsletterConfirmAction,
      url,
      ignore: unsubscribe,
      footer: email.footer,
    });
  }

  async sendNewsletterWelcome(to: string, locale: Locale, unsubscribeToken: string): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}`;
    const unsubscribe = `${this.config.appUrl}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    await this.send({
      to,
      locale,
      subject: email.newsletterConfirmedSubject,
      heading: email.newsletterWelcomeHeading,
      body: interpolate(email.newsletterConfirmedBody, { unsubscribe }),
      action: email.newsletterConfirmedAction,
      url,
      ignore: unsubscribe,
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

  async sendEmailChangeConfirm(
    to: string,
    username: string,
    locale: Locale,
    token: string,
    newEmail: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/email-change?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      locale,
      subject: email.emailChangeSubject,
      heading: email.emailChangeHeading,
      body: interpolate(email.emailChangeBody, { username, email: newEmail }),
      action: email.emailChangeAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendEmailChangeNotice(
    to: string,
    username: string,
    locale: Locale,
    newEmail: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/me/security`;
    await this.send({
      to,
      locale,
      subject: email.emailChangeNoticeSubject,
      heading: email.emailChangeNoticeSubject,
      body: interpolate(email.emailChangeNoticeBody, { username, email: newEmail }),
      action: email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendEmailChanged(
    to: string,
    username: string,
    locale: Locale,
    newEmail: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/me/security`;
    await this.send({
      to,
      locale,
      subject: email.emailChangedSubject,
      heading: email.emailChangedSubject,
      body: interpolate(email.emailChangedBody, { username, email: newEmail }),
      action: email.securityAction ?? email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendNewDeviceLogin(
    to: string,
    username: string,
    locale: Locale,
    device: string,
  ): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/me/sessions`;
    await this.send({
      to,
      locale,
      subject: email.newDeviceSubject,
      heading: email.newDeviceSubject,
      body: interpolate(email.newDeviceBody, { username, device }),
      action: email.sessionsAction ?? email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
    });
  }

  async sendDataExport(to: string, username: string, locale: Locale, json: string): Promise<void> {
    const email = messages[locale].Emails;
    const url = `${this.config.appUrl}/${locale}/me/security`;
    await this.send({
      to,
      locale,
      subject: email.exportSubject,
      heading: email.exportSubject,
      body: interpolate(email.exportBody, { username }),
      action: email.securityAction ?? email.resetAction,
      url,
      ignore: email.verifyIgnore,
      footer: email.footer,
      attachments: [
        {
          filename: "netmekan-veri-kopyasi.json",
          content: json,
          contentType: "application/json",
        },
      ],
    });
  }

  async sendAccountDeletionScheduled(to: string, username: string, locale: Locale): Promise<void> {
    await this.sendNotice(to, username, locale, "deletionScheduled");
  }

  async sendAccountDeletionCancelled(to: string, username: string, locale: Locale): Promise<void> {
    await this.sendNotice(to, username, locale, "deletionCancelled");
  }

  async sendMfaChanged(
    to: string,
    username: string,
    locale: Locale,
    enabled: boolean,
  ): Promise<void> {
    await this.sendNotice(to, username, locale, enabled ? "mfaEnabled" : "mfaDisabled");
  }

  async sendContactMessage(input: {
    name: string;
    email: string;
    subject: string;
    message: string;
    ipHash: string;
    requestId?: string;
  }): Promise<void> {
    const text = [
      `From: ${input.name} <${input.email}>`,
      `IP hash: ${input.ipHash}`,
      `Request: ${input.requestId ?? "-"}`,
      "",
      input.message,
    ].join("\n");
    try {
      await this.transporter.sendMail({
        from: this.config.env.MAIL_FROM,
        to: this.config.env.CONTACT_INBOX,
        replyTo: input.email,
        subject: `[contact] ${input.subject}`,
        text,
      });
    } catch (error: unknown) {
      this.logger.error(
        `Contact email delivery failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
      throw error;
    }
  }

  private async sendNotice(
    to: string,
    username: string,
    locale: Locale,
    key: "deletionScheduled" | "deletionCancelled" | "mfaEnabled" | "mfaDisabled",
  ): Promise<void> {
    const email = messages[locale].Emails;
    const subject = email[`${key}Subject`];
    const body = email[`${key}Body`];
    await this.send({
      to,
      locale,
      subject,
      heading: subject,
      body: interpolate(body, { username }),
      action: email.securityAction ?? email.resetAction,
      url: `${this.config.appUrl}/${locale}/me/security`,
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
    replyTo?: string;
    attachments?: Array<{ filename: string; content: string; contentType: string }>;
  }): Promise<void> {
    const text = `${input.heading}\n\n${input.body}\n\n${input.action}: ${input.url}\n\n${input.ignore}\n\n${input.footer}`;
    try {
      await this.transporter.sendMail({
        from: this.config.env.MAIL_FROM,
        to: input.to,
        replyTo: input.replyTo,
        subject: input.subject,
        text,
        html: renderHtml(input),
        attachments: input.attachments,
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
