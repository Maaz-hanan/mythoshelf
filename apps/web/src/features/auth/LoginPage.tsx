import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@mythoshelf/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { login } from "../../api/auth";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { AuthLayout } from "./AuthLayout";
import { applyApiError, safeRedirectTarget } from "./formErrors";
import { completeSignIn } from "./session";

const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export function LoginPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginFormSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values);
      await completeSignIn(queryClient);
      void navigate(safeRedirectTarget((location.state as { from?: unknown } | null)?.from), { replace: true });
    } catch (error) {
      applyApiError(error, setError, ["email", "password"]);
    }
  });

  return (
    <AuthLayout title="Log in" intro="Welcome back to your library.">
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
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <div className="space-y-2 text-sm text-ink-muted">
        <p>
          <Link to="/forgot-password" className="text-accent underline underline-offset-4">
            Forgot your password?
          </Link>
        </p>
        <p>
          New here?{" "}
          <Link to="/register" className="text-accent underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
