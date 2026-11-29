import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@mythoshelf/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { forgotPassword } from "../../api/auth";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { AuthLayout } from "./AuthLayout";
import { applyApiError } from "./formErrors";

const forgotFormSchema = z.object({ email: emailSchema });

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotFormSchema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await forgotPassword(values.email);
      setSent(true);
    } catch (error) {
      applyApiError(error, setError, ["email"]);
    }
  });

  if (sent) {
    return (
      <AuthLayout title="Check your email">
        {/* The server answers the same for known and unknown addresses, so we must not say which one this was. */}
        <p role="status">
          If an account exists for that address, we&apos;ve sent a link to reset your password. It works for one
          hour.
        </p>
        <Link to="/login" className="text-sm text-accent underline underline-offset-4">
          Back to log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" intro="Enter your email and we'll send you a reset link.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={errors.root?.server?.message} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <Link to="/login" className="text-sm text-accent underline underline-offset-4">
        Back to log in
      </Link>
    </AuthLayout>
  );
}
