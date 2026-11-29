import { userResponseSchema } from "@mythoshelf/contracts";
import { apiRequest, noContentSchema } from "./client";

export async function updateProfile(input: { displayName: string; username: string; bio: string }) {
  const response = await apiRequest("/users/me", userResponseSchema, { method: "PATCH", body: input });
  return response.data.user;
}

export function changePassword(input: { currentPassword: string; newPassword: string }) {
  return apiRequest("/users/me/password", noContentSchema, { method: "PATCH", body: input });
}

export function deleteAccount(password: string) {
  return apiRequest("/users/me", noContentSchema, { method: "DELETE", body: { password } });
}
