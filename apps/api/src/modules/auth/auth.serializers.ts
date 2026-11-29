import type { OwnerUser, Preferences } from "@mythoshelf/contracts";

// Structural types: only the columns we actually read, so we never accidentally pass passwordHash on.
type UserRow = {
  id: string;
  username: string;
  email: string;
  emailVerifiedAt: Date | null;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  profileVisibility: "PRIVATE" | "PUBLIC";
  createdAt: Date;
};

type PreferenceRow = {
  showPosters: boolean;
  defaultLibraryView: "GRID" | "LIST";
  publicStatsEnabled: boolean;
};

/** The account owner's own view of themselves. An explicit allow-list: passwordHash can never appear. */
export function toOwnerUser(user: UserRow): OwnerUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    profileVisibility: user.profileVisibility,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toPreferences(preference: PreferenceRow | null): Preferences {
  return {
    showPosters: preference?.showPosters ?? true,
    defaultLibraryView: preference?.defaultLibraryView ?? "GRID",
    publicStatsEnabled: preference?.publicStatsEnabled ?? false,
  };
}
