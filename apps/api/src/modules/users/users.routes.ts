import {
  changePasswordSchema,
  deleteAccountSchema,
  updatePreferencesSchema,
  updateProfileSchema,
  type UpdatePreferencesInput,
  type UpdateProfileInput,
} from "@mythoshelf/contracts";
import { Router } from "express";
import { SESSION_COOKIE_NAME } from "../../config/constants";
import { csrfProtect, requireAuth } from "../../middleware/auth";
import { sensitiveActionLimiter } from "../../middleware/authRateLimit";
import { validateBody } from "../../middleware/validate";
import { sessionCookieOptions } from "../auth/auth.routes";
import { toOwnerUser, toPreferences } from "../auth/auth.serializers";
import {
  changePassword,
  deleteAccount,
  getPreferences,
  updatePreferences,
  updateProfile,
} from "./users.service";

export const usersRouter = Router();

// Applied per route (not router-wide) because Stage 7 adds PUBLIC routes under /users/:username.
const mustBeLoggedIn = [requireAuth, csrfProtect];

usersRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// PATCH /users/me
usersRouter.patch("/me", ...mustBeLoggedIn, validateBody(updateProfileSchema), async (req, res) => {
  const user = await updateProfile(req.auth!.userId, req.body as UpdateProfileInput);
  res.json({ data: { user: toOwnerUser(user) } });
});

// PATCH /users/me/password
usersRouter.patch(
  "/me/password",
  ...mustBeLoggedIn,
  sensitiveActionLimiter,
  validateBody(changePasswordSchema),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
    await changePassword(req.auth!.userId, req.auth!.sessionId, currentPassword, newPassword);
    res.status(204).end();
  },
);

// GET /users/me/preferences
usersRouter.get("/me/preferences", ...mustBeLoggedIn, async (req, res) => {
  res.json({ data: toPreferences(await getPreferences(req.auth!.userId)) });
});

// PATCH /users/me/preferences
usersRouter.patch("/me/preferences", ...mustBeLoggedIn, validateBody(updatePreferencesSchema), async (req, res) => {
  const saved = await updatePreferences(req.auth!.userId, req.body as UpdatePreferencesInput);
  res.json({ data: toPreferences(saved) });
});

// DELETE /users/me   body: { password }
usersRouter.delete(
  "/me",
  ...mustBeLoggedIn,
  sensitiveActionLimiter,
  validateBody(deleteAccountSchema),
  async (req, res) => {
    await deleteAccount(req.auth!.userId, (req.body as { password: string }).password);
    res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);
    res.status(204).end();
  },
);
