import { testOutbox, type MailMessage } from "../src/modules/mail/mailer";

export function clearOutbox() {
  testOutbox.length = 0;
}

/** Mail sent to one address, oldest first. */
export function mailsTo(address: string): MailMessage[] {
  return testOutbox.filter((m) => m.to === address);
}

/** The token inside the link of the newest email sent to an address. */
export function latestTokenFor(address: string): string {
  const mail = mailsTo(address).at(-1);
  const match = mail?.text.match(/token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error(`no email with a token link was sent to ${address}`);
  return match[1];
}
