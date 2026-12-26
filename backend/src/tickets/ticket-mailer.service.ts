import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface TicketAssignedEmailPayload {
  to: string;
  assigneeUsername: string;
  ticketCode: string;
  title: string;
  description: string;
  site: string;
  createdBy: string;
}

@Injectable()
export class TicketMailerService {
  private readonly logger = new Logger(TicketMailerService.name);
  private transporter: Transporter | null = null;
  private transporterChecked = false;

  async sendTicketAssignedEmail(
    payload: TicketAssignedEmailPayload,
  ): Promise<boolean> {
    const recipient = payload.to.trim();
    if (!recipient) {
      return false;
    }

    const webhook = this.getWebhookConfig();
    const transporter = webhook ? null : this.getTransporter();
    if (!webhook && !transporter) {
      this.logger.warn(
        `Email belum dikonfigurasi. Isi MAIL_WEBHOOK_URL dan MAIL_SECRET, atau SMTP_HOST, SMTP_USER, dan SMTP_PASS. Lewati pengiriman email untuk ${payload.ticketCode}.`,
      );
      return false;
    }

    const from =
      process.env.MAIL_FROM?.trim() ||
      process.env.SMTP_USER?.trim() ||
      'no-reply@broadcast-ministry.local';

    const subject = `[${payload.ticketCode}] Ticket baru ditugaskan ke Anda: ${payload.title}`;
    const descriptionText = payload.description.trim() || '-';
    const rawFrontendOrigin = process.env.FRONTEND_ORIGIN?.trim() || '';
    const frontendBaseUrl = rawFrontendOrigin.replace(/\/+$/, '');
    const ticketUrl = frontendBaseUrl ? `${frontendBaseUrl}/ticket` : '';

    const textLines = [
      `Halo ${payload.assigneeUsername},`,
      '',
      'Ada ticket baru yang dibuat dan ditugaskan kepada Anda:',
      '',
      `Kode Ticket : ${payload.ticketCode}`,
      `Judul       : ${payload.title}`,
      `Site        : ${payload.site}`,
      `Dibuat oleh : ${payload.createdBy}`,
      `Deskripsi   : ${descriptionText}`,
    ];
    if (ticketUrl) {
      textLines.push('', `Buka Ticket di Aplikasi: ${ticketUrl}`);
    }
    textLines.push(
      '',
      '--',
      'Email ini dikirim otomatis oleh Broadcast Ministry App.',
    );

    const html = this.buildTicketAssignedHtml({
      assigneeUsername: payload.assigneeUsername,
      ticketCode: payload.ticketCode,
      title: payload.title,
      site: payload.site,
      createdBy: payload.createdBy,
      descriptionText,
      ticketUrl,
    });

    try {
      const text = textLines.join('\n');
      if (webhook) {
        await this.sendViaWebhook(webhook, {
          to: recipient,
          subject,
          text,
          html,
        });
      } else if (transporter) {
        await transporter.sendMail({
          from,
          to: recipient,
          subject,
          text,
          html,
        });
      }
      this.logger.log(
        `Email notifikasi ${payload.ticketCode} berhasil dikirim ke ${recipient}.`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Gagal mengirim email notifikasi ${payload.ticketCode} ke ${recipient}`,
        error instanceof Error ? error.stack : String(error),
      );
      return false;
    }
  }

  private getWebhookConfig(): { url: string; secret: string } | null {
    const url = process.env.MAIL_WEBHOOK_URL?.trim();
    const secret = process.env.MAIL_SECRET?.trim();
    if (!url || !secret) {
      return null;
    }
    return { url, secret };
  }

  private async sendViaWebhook(
    webhook: { url: string; secret: string },
    message: { to: string; subject: string; text: string; html: string },
  ): Promise<void> {
    const response = await fetch(webhook.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: webhook.secret,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
    });

    const raw = await response.text();
    let parsed: { ok?: boolean; error?: string } | null = null;
    try {
      parsed = JSON.parse(raw) as { ok?: boolean; error?: string };
    } catch {
      parsed = null;
    }

    if (!response.ok || !parsed?.ok) {
      const detail = parsed?.error || raw.replace(/\s+/g, ' ').slice(0, 180);
      throw new Error(
        `Apps Script menolak pengiriman (${response.status}): ${detail || 'respons kosong'}`,
      );
    }
  }

  private buildTicketAssignedHtml(data: {
    assigneeUsername: string;
    ticketCode: string;
    title: string;
    site: string;
    createdBy: string;
    descriptionText: string;
    ticketUrl: string;
  }): string {
    const safeAssignee = this.escapeHtml(data.assigneeUsername);
    const safeCode = this.escapeHtml(data.ticketCode);
    const safeTitle = this.escapeHtml(data.title);
    const safeSite = this.escapeHtml(data.site);
    const safeCreatedBy = this.escapeHtml(data.createdBy);
    const safeDescription = this.escapeHtml(data.descriptionText).replace(
      /\n/g,
      '<br />',
    );
    const safeUrl = data.ticketUrl ? this.escapeHtml(data.ticketUrl) : '';

    const ctaSection = safeUrl
      ? `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top: 24px;">
                <tr>
                  <td align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#0a0a0a" style="border-radius: 8px;">
                          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 28px; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px; letter-spacing: 0.01em;">
                            Buka Ticket di Aplikasi &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 12px;">
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #71717a;">
                      Atau buka tautan berikut: <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color: #0a0a0a; text-decoration: underline; word-break: break-all;">${safeUrl}</a>
                    </p>
                  </td>
                </tr>
              </table>`
      : '';

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeCode} - ${safeTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0a0a0a; -webkit-font-smoothing: antialiased;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f4f4f5; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #0a0a0a; padding: 24px 28px;">
              <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #a1a1aa;">
                Broadcast Ministry
              </p>
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; line-height: 1.3; color: #ffffff;">
                Ticket Baru Ditugaskan
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 28px;">
              <p style="margin: 0 0 10px 0; font-size: 15px; line-height: 1.5; color: #0a0a0a;">
                Halo <strong>${safeAssignee}</strong>,
              </p>
              <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.6; color: #52525b;">
                Ada ticket baru yang dibuat dan ditugaskan kepada Anda. Berikut ringkasan detailnya:
              </p>

              <!-- Ticket Card -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px;">
                <tr>
                  <td style="padding: 18px 20px;">
                    <!-- Badges -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                      <tr>
                        <td style="background-color: #0a0a0a; color: #ffffff; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; padding: 4px 9px; border-radius: 5px;">
                          ${safeCode}
                        </td>
                        <td style="width: 8px;"></td>
                        <td style="background-color: #e4e4e7; color: #18181b; font-size: 11px; font-weight: 600; letter-spacing: 0.04em; padding: 4px 9px; border-radius: 5px;">
                          ${safeSite}
                        </td>
                      </tr>
                    </table>

                    <!-- Title -->
                    <p style="margin: 0 0 14px 0; font-size: 17px; font-weight: 700; line-height: 1.35; color: #0a0a0a;">
                      ${safeTitle}
                    </p>

                    <!-- Metadata rows -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top: 1px solid #e4e4e7;">
                      <tr>
                        <td style="padding: 10px 0 6px 0; font-size: 13px; color: #71717a; width: 110px; vertical-align: top;">
                          Kode Ticket
                        </td>
                        <td style="padding: 10px 0 6px 0; font-size: 13px; font-weight: 600; color: #0a0a0a; vertical-align: top;">
                          ${safeCode}
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-size: 13px; color: #71717a; vertical-align: top;">
                          Site
                        </td>
                        <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #0a0a0a; vertical-align: top;">
                          ${safeSite}
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0 12px 0; font-size: 13px; color: #71717a; vertical-align: top;">
                          Dibuat oleh
                        </td>
                        <td style="padding: 6px 0 12px 0; font-size: 13px; font-weight: 600; color: #0a0a0a; vertical-align: top;">
                          ${safeCreatedBy}
                        </td>
                      </tr>
                    </table>

                    <!-- Description -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top: 1px solid #e4e4e7;">
                      <tr>
                        <td style="padding-top: 12px;">
                          <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #71717a;">
                            Deskripsi
                          </p>
                          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #27272a;">
                            ${safeDescription}
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              ${ctaSection}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafafa; border-top: 1px solid #e4e4e7; padding: 16px 28px; text-align: center;">
              <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #71717a;">
                Email ini dikirim otomatis oleh <strong>Broadcast Ministry App</strong>.<br />
                Mohon tidak membalas email ini.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  private getTransporter(): Transporter | null {
    if (this.transporterChecked) {
      return this.transporter;
    }
    this.transporterChecked = true;

    const host = process.env.SMTP_HOST?.trim();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const port = Number(process.env.SMTP_PORT || '465');
    const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
    const secure =
      secureEnv !== undefined && secureEnv !== ''
        ? secureEnv === 'true' || secureEnv === '1'
        : port === 465;

    if (!host || !user || !pass) {
      this.transporter = null;
      return null;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port: Number.isFinite(port) ? port : 465,
      secure,
      auth: { user, pass },
    });

    return this.transporter;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
