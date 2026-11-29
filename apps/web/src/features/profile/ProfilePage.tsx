import { zodResolver } from "@hookform/resolvers/zod";
import { bioSchema, displayNameSchema, usernameSchema } from "@mythoshelf/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { updateProfile } from "../../api/users";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { TextField } from "../../components/ui/TextField";
import { useToast } from "../../components/ui/toast-context";
import { PageLoading } from "../auth/PageLoading";
import { applyApiError } from "../auth/formErrors";
import { sessionKeys, useSession } from "../auth/session";
import type { SessionData } from "../../api/auth";

const profileFormSchema = z.object({
  displayName: displayNameSchema,
  username: usernameSchema,
  bio: bioSchema,
});

export function ProfilePage() {
  const session = useSession();
  if (!session.data) return <PageLoading />; // RequireAuth guarantees data; this keeps TypeScript honest
  const { user } = session.data;

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Your profile</h1>
        <p className="text-ink-muted">
          @{user.username} · {user.email} ·{" "}
          {user.emailVerified ? "email verified" : "email not verified yet"}
        </p>
      </div>
      <Card className="max-w-xl">
        <h2 className="mb-4 text-lg font-medium">Edit profile</h2>
        {/* key: if the saved profile changes from elsewhere, the form restarts with the new values */}
        <ProfileForm key={`${user.username}|${user.displayName}|${user.bio ?? ""}`} user={user} />
      </Card>
    </div>
  );
}

function ProfileForm({ user }: { user: SessionData["user"] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { displayName: user.displayName, username: user.username, bio: user.bio ?? "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const updated = await updateProfile(values);
      queryClient.setQueryData<SessionData | null>(sessionKeys.me, (old) => (old ? { ...old, user: updated } : old));
      toast.show("Profile saved.");
    } catch (error) {
      applyApiError(error, setError, ["displayName", "username", "bio"]);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormAlert message={errors.root?.server?.message} />
      <TextField label="Display name" error={errors.displayName?.message} {...register("displayName")} />
      <TextField
        label="Username"
        autoCapitalize="none"
        hint="Letters, numbers and underscores. Shown as @username."
        error={errors.username?.message}
        {...register("username")}
      />
      <TextAreaField label="Bio" hint="Up to 500 characters." error={errors.bio?.message} {...register("bio")} />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
