export const DISPLAY_NAME_LIMIT = 60;
export const BIO_LIMIT = 160;
export const AVATAR_DATA_LIMIT = 180_000;
export const AVATAR_COLORS = ['slate', 'violet', 'teal', 'blue', 'rose', 'amber'] as const;

export type AvatarColor = typeof AVATAR_COLORS[number];
export type AchievementId = 'firstRecall' | 'weekStreak' | 'levelFive';

export interface ProfileCustomization {
  version: 1;
  displayName?: string;
  bio: string;
  color: AvatarColor;
  // An omitted picture uses the account photo. Null explicitly selects initials.
  picture?: string | null;
}

export const DEFAULT_PROFILE: ProfileCustomization = { version: 1, bio: '', color: 'slate' };
