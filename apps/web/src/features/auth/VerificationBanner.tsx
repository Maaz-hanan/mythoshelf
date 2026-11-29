import { useState } from "react";
import { resendVerification } from "../../api/auth";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/toast-context";

/** Shown to logged-in users whose email is not verified yet. Nothing is blocked (decision S1); it is a reminder. */
export function VerificationBanner() {
  const toast = useToast();
  const [sending, setSending] = useState(false);

  const resend = async () => {
    setSending(true);
    try {
      await resendVerification();
      toast.show("Verification email sent. Check your inbox.");
    } catch (error) {
      toast.show(error instanceof ApiError ? error.message : "Could not send the email. Try again.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="border-b border-warn/40 bg-warn/10">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-3 px-4 py-2 text-sm sm:px-6">
        <p className="flex-1">Please verify your email address. We sent you a link when you signed up.</p>
        <Button variant="secondary" onClick={() => void resend()} disabled={sending}>
          {sending ? "Sending…" : "Resend email"}
        </Button>
      </div>
    </div>
  );
}
