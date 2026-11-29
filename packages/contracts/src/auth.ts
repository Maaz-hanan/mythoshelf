import { z } from "zod";
import { libraryViewSchema, visibilitySchema } from "./enums";

/** Usernames are stored lowercase: 3-30 characters of a-z, 0-9 and underscore. */
export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

/** Names that would clash with routes or look official. Blocked at registration and rename. */
export const RESERVED_USERNAMES: readonly string[] = [
  "admin",
  "administrator",
  "api",
  "app",
  "auth",
  "bookmarks",
  "c",
  "collections",
  "discover",
  "following",
  "help",
  "library",
  "login",
  "logout",
  "me",
  "media",
  "moderator",
  "mythoshelf",
  "null",
  "profile",
  "register",
  "root",
  "s",
  "settings",
  "signup",
  "statistics",
  "support",
  "system",
  "u",
  "undefined",
  "user",
  "users",
];

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** Trimmed and lowercased, then checked. The same schema runs in the browser and on the server. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long.")
  .pipe(z.email("Enter a valid email address."));

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_REGEX, "Use 3-30 characters: letters, numbers and underscores only.")
  .refine((value) => !RESERVED_USERNAMES.includes(value), "This username is reserved.");

/** Length only. The common-password check needs a data file, so it runs on the server. Never trimmed. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`);

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a display name.")
  .max(50, "Display name must be at most 50 characters.");

// ───────── Requests ─────────
// .strict(): unknown keys are rejected (400) instead of silently ignored.

export const registerSchema = z
  .object({
    email: emailSchema,
    username: usernameSchema,
    password: passwordSchema,
    displayName: displayNameSchema.optional(),
  })
  .strict();
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
  .object({
    email: emailSchema,
    // Login only checks that something was sent; the password policy applies when it is set.
    password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX_LENGTH),
  })
  .strict();
export type LoginInput = z.infer<typeof loginSchema>;

// ───────── Responses ─────────

export const ownerUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  displayName: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  profileVisibility: visibilitySchema,
  createdAt: z.string(),
});
export type OwnerUser = z.infer<typeof ownerUserSchema>;

export const preferencesSchema = z.object({
  showPosters: z.boolean(),
  defaultLibraryView: libraryViewSchema,
  publicStatsEnabled: z.boolean(),
});
export type Preferences = z.infer<typeof preferencesSchema>;

/** Response of POST /auth/register and POST /auth/login. */
export const sessionResponseSchema = z.object({
  data: z.object({ user: ownerUserSchema, csrfToken: z.string() }),
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

/** Response of GET /auth/me. */
export const meResponseSchema = z.object({
  data: z.object({ user: ownerUserSchema, preferences: preferencesSchema, csrfToken: z.string() }),
});
export type MeResponse = z.infer<typeof meResponseSchema>;

// ───────── Recovery and account (zip 08) ─────────

/** Email-link tokens are 43 characters; the cap only stops absurd input. */
const tokenSchema = z.string().min(1, "Token is missing.").max(200);

export const verifyEmailSchema = z.object({ token: tokenSchema }).strict();
export const forgotPasswordSchema = z.object({ email: emailSchema }).strict();
export const resetPasswordSchema = z.object({ token: tokenSchema, newPassword: passwordSchema }).strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
  })
  .strict();

export const deleteAccountSchema = z
  .object({ password: z.string().min(1, "Enter your password to confirm.").max(PASSWORD_MAX_LENGTH) })
  .strict();

export const bioSchema = z.string().trim().max(500, "Bio must be at most 500 characters.");

/** PATCH /users/me. Only these fields can ever be changed here (email and password have own flows). */
export const updateProfileSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    bio: bioSchema.nullable().optional(),
    username: usernameSchema.optional(),
    profileVisibility: visibilitySchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to change.");
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updatePreferencesSchema = z
  .object({
    showPosters: z.boolean().optional(),
    defaultLibraryView: libraryViewSchema.optional(),
    publicStatsEnabled: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to change.");
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;

export const userResponseSchema = z.object({ data: z.object({ user: ownerUserSchema }) });
export const preferencesResponseSchema = z.object({ data: preferencesSchema });
/** 202 body for forgot-password and resend-verification: identical whether or not anything was sent. */
export const acceptedResponseSchema = z.object({ data: z.object({ accepted: z.literal(true) }) });
