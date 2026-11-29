import {
  acceptedResponseSchema,
  meResponseSchema,
  sessionResponseSchema,
  type LoginInput,
  type MeResponse,
  type RegisterInput,
} from "@mythoshelf/contracts";
import { ApiError, apiRequest, noContentSchema, setCsrfToken } from "./client";

export type SessionData = MeResponse["data"];

/**
 * Who is logged in? Returns null when nobody is (the server answers 401, which is a normal answer here,
 * not a failure). Also remembers the CSRF token the server hands us.
 */
export async function fetchSession(): Promise<SessionData | null> {
  try {
    const response = await apiRequest("/auth/me", meResponseSchema, { handleUnauthenticated: false });
    setCsrfToken(response.data.csrfToken);
    return response.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setCsrfToken(null);
      return null;
    }
    throw error;
  }
}

export async function register(input: RegisterInput) {
  const response = await apiRequest("/auth/register", sessionResponseSchema, {
    method: "POST",
    body: input,
    handleUnauthenticated: false,
  });
  setCsrfToken(response.data.csrfToken);
}

export async function login(input: LoginInput) {
  const response = await apiRequest("/auth/login", sessionResponseSchema, {
    method: "POST",
    body: input,
    handleUnauthenticated: false, // 401 here means "wrong email or password", not "session ended"
  });
  setCsrfToken(response.data.csrfToken);
}

export function logout() {
  return apiRequest("/auth/logout", noContentSchema, { method: "POST" });
}

export function verifyEmail(token: string) {
  return apiRequest("/auth/verify-email", noContentSchema, { method: "POST", body: { token } });
}

export function resendVerification() {
  return apiRequest("/auth/resend-verification", acceptedResponseSchema, { method: "POST" });
}

export function forgotPassword(email: string) {
  return apiRequest("/auth/forgot-password", acceptedResponseSchema, { method: "POST", body: { email } });
}

export function resetPassword(token: string, newPassword: string) {
  return apiRequest("/auth/reset-password", noContentSchema, { method: "POST", body: { token, newPassword } });
}
