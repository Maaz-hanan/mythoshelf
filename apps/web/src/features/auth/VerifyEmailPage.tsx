import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { verifyEmail } from "../../api/auth";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { AuthLayout } from "./AuthLayout";
import { sessionKeys } from "./session";

type Status = "idle" | "working" | "done" | "invalid" | "failed";

/**
 * The link in the email opens this page; the user presses a button to confirm. We do NOT verify on page load:
 * links are sometimes pre-opened by mail scanners, and React StrictMode runs effects twice in development,
 * which would spend the one-time token before the person ever saw the page.
 */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("idle");

  if (!token) {
    return (
      <AuthLayout title="This link doesn't work">
        <p>The verification link is incomplete. Open it again from your email.</p>
      </AuthLayout>
    );
  }

  const confirm = async () => {
    setStatus("working");
    try {
      await verifyEmail(token);
      await queryClient.invalidateQueries({ queryKey: sessionKeys.me }); // banner disappears if logged in
      setStatus("done");
    } catch (error) {
      setStatus(error instanceof ApiError && error.code === "INVALID_TOKEN" ? "invalid" : "failed");
    }
  };

  if (status === "done") {
    return (
      <AuthLayout title="Email confirmed">
        <p role="status">Thanks! Your email address is verified.</p>
        <Link to="/" className="text-accent underline underline-offset-4">
          Continue to MythoShelf
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Confirm your email" intro="One click to finish.">
      {status === "invalid" && (
        <p role="alert" className="text-sm text-bad">
          This link is invalid, already used, or expired. Log in and use &ldquo;Resend email&rdquo; to get a new one.
        </p>
      )}
      {status === "failed" && (
        <p role="alert" className="text-sm text-bad">
          Something went wrong. Please try again.
        </p>
      )}
      <Button className="w-full" onClick={() => void confirm()} disabled={status === "working"}>
        {status === "working" ? "Confirming…" : "Confirm my email"}
      </Button>
    </AuthLayout>
  );
}
