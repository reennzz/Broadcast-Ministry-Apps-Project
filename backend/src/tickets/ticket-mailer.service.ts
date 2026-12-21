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

    const transporter = this.getTransporter();
    if (!transporter) {
      this.logger.warn(
        `SMTP belum dikonfigurasi. Lewati pengiriman email untuk ${payload.ticketCode}.`,
      );
      return false;
    }

    const from =
      process.env.MAIL_FROM?.trim() ||
      process.env.SMTP_USER?.trim() ||
      'no-reply@broadcast-ministry.local';

    const subject = `[${payload.ticketCode}] Ticket baru ditugaskan ke Anda: ${payload.title}`;
    const descriptionText = payload.description.trim() || '-';
    const frontendOrigin = process.env.FRONTEND_ORIGIN?.trim();

    const textLines = [
      `Halo ${payload.assigneeUsername},`,
      '',
      'Ada ticket baru yang dibuat dan di-assign kepada Anda:',
      `Kode Ticket : ${payload.ticketCode}`,
      `Judul       : ${payload.title}`,
      `Site        : ${payload.site}`,
      `Dibuat oleh : ${payload.createdBy}`,
      `Deskripsi   : ${descriptionText}`,
    ];
    if (frontendOrigin) {
      textLines.push('', `Buka aplikasi: ${frontendOrigin}`);
    }

    const htmlDescription = this.escapeHtml(descriptionText).replace(
      /\n/g,
      '<br />',
    );
    const htmlLines = [
      `<p>Halo <strong>${this.escapeHtml(payload.assigneeUsername)}</strong>,</p>`,
      '<p>Ada ticket baru yang dibuat dan di-assign kepada Anda:</p>',
      '<table cellpadding="6" cellspacing="0" style="border-collapse: collapse;">',
      `<tr><td><strong>Kode Ticket</strong></td><td>${this.escapeHtml(payload.ticketCode)}</td></tr>`,
      `<tr><td><strong>Judul</strong></td><td>${this.escapeHtml(payload.title)}</td></tr>`,
      `<tr><td><strong>Site</strong></td><td>${this.escapeHtml(payload.site)}</td></tr>`,
      `<tr><td><strong>Dibuat oleh</strong></td><td>${this.escapeHtml(payload.createdBy)}</td></tr>`,
      `<tr><td valign="top"><strong>Deskripsi</strong></td><td>${htmlDescription}</td></tr>`,
      '</table>',
    ];
    if (frontendOrigin) {
      const safeUrl = this.escapeHtml(frontendOrigin);
      htmlLines.push(
        `<p style="margin-top: 16px;"><a href="${safeUrl}">Buka Aplikasi Broadcast Ministry</a></p>`,
      );
    }

    try {
      await transporter.sendMail({
        from,
        to: recipient,
        subject,
        text: textLines.join('\n'),
        html: htmlLines.join('\n'),
      });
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
