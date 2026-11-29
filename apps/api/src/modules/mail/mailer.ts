import nodemailer from "nodemailer";
import { env } from "../../config/env";
import { logger } from "../../config/logger";

export type MailMessage = { to: string; subject: string; text: string };

/** In tests nothing is sent: messages land here so tests can read the link inside them. */
export const testOutbox: MailMessage[] = [];

// Development: Mailpit (docker-compose) on localhost:1025 catches everything; nothing leaves your Mac.
// Production provider and credentials are chosen at Stage 8.
const transport =
  env.NODE_ENV === "test"
    ? null
    : nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: false });

export async function sendMail(message: MailMessage): Promise<void> {
  if (!transport) {
    testOutbox.push(message);
    return;
  }
  await transport.sendMail({ from: env.MAIL_FROM, ...message });
}

/**
 * Like sendMail but never throws. A mail outage must not make registration fail, and for
 * forgot-password an error would reveal that the account exists. We log it (without the address) instead.
 */
export async function sendMailSafely(message: MailMessage): Promise<void> {
  try {
    await sendMail(message);
  } catch (error) {
    logger.error({ err: error, subject: message.subject }, "failed to send email");
  }
}
