import { useState, type ReactNode } from 'react';
import type { AvatarColor } from '../../types/profile.ts';

export function ProfileAvatar({ name, picture, color, preview, showStatus = false }: {
  name: string;
  picture?: string;
  color: AvatarColor;
  preview?: ReactNode;
  showStatus?: boolean;
}) {
  const [failedPicture, setFailedPicture] = useState<string>();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  return (
    <span className="user-profile-badge__avatar" data-avatar-color={color} aria-hidden="true">
      {preview ?? (picture && picture !== failedPicture ? (
        <img
          src={picture}
          alt=""
          referrerPolicy="no-referrer"
          className="user-profile-badge__avatar-img"
          onError={() => setFailedPicture(picture)}
        />
      ) : initials)}
      {showStatus && <span className="user-profile-badge__status-dot" />}
    </span>
  );
}
