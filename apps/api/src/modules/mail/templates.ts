import type { MailMessage } from "./mailer";

type Body = Omit<MailMessage, "to">;

export function verificationEmail(link: string): Body {
  return {
    subject: "Verify your MythoShelf email",
    text:
      "Welcome to MythoShelf!\n\n" +
      "Confirm your email address by opening this link (valid for 24 hours):\n\n" +
      `${link}\n\n` +
      "If you did not create an account, you can ignore this email.\n",
  };
}

export function passwordResetEmail(link: string): Body {
  return {
    subject: "Reset your MythoShelf password",
    text:
      "We received a request to reset your MythoShelf password.\n\n" +
      "Open this link to choose a new one (valid for 1 hour, works once):\n\n" +
      `${link}\n\n` +
      "If you did not ask for this, ignore this email; your password has not changed.\n",
  };
}
