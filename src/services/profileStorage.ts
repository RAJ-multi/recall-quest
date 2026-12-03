import { storageNamespace } from './storageNamespace.ts';
import {
  AVATAR_COLORS, AVATAR_DATA_LIMIT, BIO_LIMIT, DEFAULT_PROFILE, DISPLAY_NAME_LIMIT,
  type AvatarColor, type ProfileCustomization,
} from '../types/profile.ts';

export const PROFILE_STORAGE_KEY = 'recall_quest_profile_v1';

export function getEffectiveProfileKey() {
  return storageNamespace.resolveKey(PROFILE_STORAGE_KEY);
}

function sanitizeProfile(raw: unknown): ProfileCustomization {
  if (!raw || typeof raw !== 'object') return DEFAULT_PROFILE;
  const value = raw as Partial<ProfileCustomization>;
  if (value.version !== 1) return DEFAULT_PROFILE;

  const displayName = typeof value.displayName === 'string' ? value.displayName.trim() : undefined;
  const picture = value.picture;
  const safePicture = typeof picture === 'string' && picture.length <= AVATAR_DATA_LIMIT &&
    /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(picture);

  return {
    version: 1,
    displayName: displayName && displayName.length <= DISPLAY_NAME_LIMIT ? displayName : undefined,
    bio: typeof value.bio === 'string' && value.bio.length <= BIO_LIMIT ? value.bio.trim() : '',
    color: AVATAR_COLORS.includes(value.color as AvatarColor) ? value.color! : DEFAULT_PROFILE.color,
    picture: picture === null || safePicture ? picture : undefined,
  };
}

export function loadProfileCustomization(key: string): ProfileCustomization {
  try {
    return sanitizeProfile(JSON.parse(localStorage.getItem(key) ?? 'null'));
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfileCustomization(profile: ProfileCustomization, key: string): boolean {
  if (key !== getEffectiveProfileKey()) return false;
  try {
    localStorage.setItem(key, JSON.stringify(sanitizeProfile(profile)));
    return true;
  } catch {
    return false;
  }
}

export function getAccountAvatar(url?: string): string | undefined {
  try {
    if (url && new URL(url).protocol === 'https:') return url;
  } catch {
    // An invalid provider avatar falls back to initials.
  }
  return undefined;
}
