import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type LoginInput,
  type RegisterInput,
} from "@mythoshelf/contracts";
import { Router, type Response } from "express";
import { SESSION_COOKIE_NAME } from "../../config/constants";
import { env } from "../../config/env";
import { csrfProtect, requireAuth } from "../../middleware/auth";
import { loginLimiter, mailLimiter, signupLimiter } from "../../middleware/authRateLimit";
import { validateBody } from "../../middleware/validate";
import { toOwnerUser, toPreferences } from "./auth.serializers";
import { getAccount, loginUser, registerUser } from "./auth.service";
import { revokeSession } from "./session.service";
import { requestPasswordReset, resetPassword, sendVerificationEmail, verifyEmail } from "./token.service";

export const authRouter = Router();

// Auth responses carry tokens and personal data: never let a browser or proxy cache them.
authRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

export const sessionCookieOptions = {
  httpOnly: true, // JavaScript on the page can never read the session token
  secure: env.NODE_ENV === "production", // HTTPS only in production (localhost dev runs on http)
  sameSite: "lax", // not sent on cross-site POSTs
  path: "/",
} as const;

function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE_NAME, token, { ...sessionCookieOptions, expires: expiresAt });
}

// POST /auth/register
authRouter.post("/register", signupLimiter, validateBody(registerSchema), async (req, res) => {
  // req.body was parsed by validateBody, so this cast is safe.
  const { user, session } = await registerUser(req.body as RegisterInput, req.get("user-agent"));
  setSessionCookie(res, session.token, session.expiresAt);
  // The account exists now; a failed verification email must not undo it (the user can press "resend").
  await sendVerificationEmail(user).catch((error: unknown) =>
    req.log.error({ err: error }, "could not create verification email"),
  );
  res.status(201).json({ data: { user: toOwnerUser(user), csrfToken: session.csrfToken } });
});

// POST /auth/login
authRouter.post("/login", loginLimiter, validateBody(loginSchema), async (req, res) => {
  const { user, session } = await loginUser(req.body as LoginInput, req.get("user-agent"));
  // Session fixation defence: a login always gets a brand-new session; an old one on this browser is ended.
  if (req.auth) await revokeSession(req.auth.sessionId);
  setSessionCookie(res, session.token, session.expiresAt);
  res.json({ data: { user: toOwnerUser(user), csrfToken: session.csrfToken } });
});

// POST /auth/logout
authRouter.post("/logout", requireAuth, csrfProtect, async (req, res) => {
  await revokeSession(req.auth!.sessionId); // requireAuth guarantees req.auth
  res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);
  res.status(204).end();
});

// GET /auth/me
authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await getAccount(req.auth!.userId);
  res.json({
    data: {
      user: toOwnerUser(user),
      preferences: toPreferences(user.preference),
      csrfToken: req.auth!.csrfToken,
    },
  });
});

// POST /auth/verify-email   body: { token }
authRouter.post("/verify-email", validateBody(verifyEmailSchema), async (req, res) => {
  await verifyEmail((req.body as { token: string }).token);
  res.status(204).end();
});

// POST /auth/resend-verification   (logged in)
authRouter.post("/resend-verification", requireAuth, csrfProtect, mailLimiter, async (req, res) => {
  const user = await getAccount(req.auth!.userId);
  if (!user.emailVerifiedAt) await sendVerificationEmail(user);
  res.status(202).json({ data: { accepted: true } }); // same answer whether or not mail was needed
});

// POST /auth/forgot-password   body: { email }. ALWAYS 202: never reveals whether the email has an account.
authRouter.post("/forgot-password", mailLimiter, validateBody(forgotPasswordSchema), async (req, res) => {
  await requestPasswordReset((req.body as { email: string }).email);
  res.status(202).json({ data: { accepted: true } });
});

// POST /auth/reset-password   body: { token, newPassword }
authRouter.post("/reset-password", validateBody(resetPasswordSchema), async (req, res) => {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  await resetPassword(token, newPassword);
  res.status(204).end();
});
