import { zodResolver } from "@hookform/resolvers/zod";
import { passwordSchema } from "@mythoshelf/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { z } from "zod";
import { resetPassword } from "../../api/auth";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { AuthLayout } from "./AuthLayout";
import { applyApiError } from "./formErrors";

const resetFormSchema = z
  .object({ newPassword: passwordSchema, confirm: z.string() })
  .refine((values) => values.newPassword === values.confirm, {
    path: ["confirm"],
    message: "The two passwords don't match.",
  });

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [done, setDone] = useState(false);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetFormSchema), defaultValues: { newPassword: "", confirm: "" } });

  const requestNewLink = (
    <Link to="/forgot-password" className="text-accent underline underline-offset-4">
      Request a new link
    </Link>
  );

  if (!token || linkInvalid) {
    return (
      <AuthLayout title="This link doesn't work">
        <p>The reset link is invalid, already used, or expired.</p>
        {requestNewLink}
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password changed">
        <p role="status">Your password was updated and all devices were logged out. You can log in now.</p>
        <Link to="/login" className="text-accent underline underline-offset-4">
          Go to log in
        </Link>
      </AuthLayout>
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await resetPassword(token, values.newPassword);
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === "INVALID_TOKEN") {
        setLinkInvalid(true);
        return;
      }
      applyApiError(error, setError, ["newPassword"]);
    }
  });

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={errors.root?.server?.message} />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <TextField
          label="Repeat new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register("confirm")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Change password"}
        </Button>
      </form>
    </AuthLayout>
  );
}
