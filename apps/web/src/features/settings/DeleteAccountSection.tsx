import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import { deleteAccount } from "../../api/users";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { useToast } from "../../components/ui/toast-context";
import { applyApiError } from "../auth/formErrors";
import { signOutLocally } from "../auth/session";

const deleteFormSchema = z.object({ password: z.string().min(1, "Enter your password to confirm.") });

/** Two steps on purpose: a button that reveals the confirmation, then the password. */
export function DeleteAccountSection() {
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(deleteFormSchema), defaultValues: { password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await deleteAccount(values.password);
      signOutLocally(queryClient);
      toast.show("Your account and all its data were deleted.");
      void navigate("/login", { replace: true });
    } catch (error) {
      applyApiError(error, setError, ["password"]);
    }
  });

  if (!confirming) {
    return (
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        Delete my account…
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <p className="text-sm">
        This permanently deletes your account and everything in it. It cannot be undone.
      </p>
      <FormAlert message={errors.root?.server?.message} />
      <TextField
        label="Confirm with your password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <div className="flex gap-3">
        <Button type="submit" className="bg-bad text-canvas hover:bg-bad/80" disabled={isSubmitting}>
          {isSubmitting ? "Deleting…" : "Permanently delete my account"}
        </Button>
        <Button variant="secondary" onClick={() => setConfirming(false)} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
