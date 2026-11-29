import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema, passwordSchema, usernameSchema } from "@mythoshelf/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import { register as registerAccount } from "../../api/auth";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { AuthLayout } from "./AuthLayout";
import { applyApiError } from "./formErrors";
import { completeSignIn } from "./session";

// Same field rules as the server (they come from the shared contracts package).
const registerFormSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  displayName: z.string().trim().max(50, "Display name must be at most 50 characters."),
  password: passwordSchema,
});

export function RegisterPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { email: "", username: "", displayName: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerAccount({
        email: values.email,
        username: values.username,
        password: values.password,
        displayName: values.displayName || undefined, // blank = use the username
      });
      await completeSignIn(queryClient);
      void navigate("/", { replace: true });
    } catch (error) {
      applyApiError(error, setError, ["email", "username", "password", "displayName"]);
    }
  });

  return (
    <AuthLayout title="Create your account" intro="Your library is private by default.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={errors.root?.server?.message} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
          hint="3-30 characters: letters, numbers and underscores."
          error={errors.username?.message}
          {...register("username")}
        />
        <TextField
          label="Display name (optional)"
          autoComplete="nickname"
          error={errors.displayName?.message}
          {...register("displayName")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters. A few random words make a strong password."
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="text-sm text-ink-muted">
        Already have an account?{" "}
        <Link to="/login" className="text-accent underline underline-offset-4">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
