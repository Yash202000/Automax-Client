import type { User } from "../types";

/**
 * Human-readable name for a user, falling back to username then email so a
 * record with no name set still renders something identifiable.
 *
 * Lives outside the picker components so importing it doesn't break React
 * Fast Refresh (a module must export only components for that to work).
 */
export function userDisplayName(user: User): string {
  const name = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || user.username || user.email;
}
