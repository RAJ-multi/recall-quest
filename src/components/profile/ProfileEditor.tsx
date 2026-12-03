import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { useI18n } from '../../i18n/useI18n.ts';
import type { UserAuthProfile } from '../../types/auth.ts';
import type { UserProfile } from '../../types/dashboard.ts';
import {
  AVATAR_COLORS, BIO_LIMIT, DISPLAY_NAME_LIMIT, type AchievementId, type ProfileCustomization,
} from '../../types/profile.ts';
import {
  DEFAULT_CROP, PICTURE_FILE_TYPES, PICTURE_MAX_MIB, decodeProfilePicture, drawPictureCrop, encodeProfilePicture,
  type PictureCrop,
} from '../../services/profilePicture.ts';
import { CloseIcon, TrophyIcon } from '../common/Icons.tsx';
import { ProfileAvatar } from './ProfileAvatar.tsx';
import './profile.css';

const COLOR_KEYS = {
  slate: 'profile.colorSlate', violet: 'profile.colorViolet', teal: 'profile.colorTeal',
  blue: 'profile.colorBlue', rose: 'profile.colorRose', amber: 'profile.colorAmber',
} as const;

const CROP_CONTROLS = [
  { key: 'zoom', label: 'profile.zoom', min: 1, max: 3, step: 0.05 },
  { key: 'x', label: 'profile.horizontal', min: -100, max: 100, step: 1 },
  { key: 'y', label: 'profile.vertical', min: -100, max: 100, step: 1 },
] as const;

interface ProfileEditorProps {
  id: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  profile: ProfileCustomization;
  user: UserProfile;
  account: UserAuthProfile | null;
  accountPicture?: string;
  totalXp: number;
  achievements: AchievementId[];
  reducedMotion: boolean;
  onSave: (profile: ProfileCustomization) => boolean;
  onClose: () => void;
}

export default function ProfileEditor({
  id, triggerRef, profile, user, account, accountPicture, totalXp, achievements, reducedMotion, onSave, onClose,
}: ProfileEditorProps) {
  const { t, language } = useI18n();
  const number = new Intl.NumberFormat(language);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const upload = useRef({ generation: 0, bitmap: null as ImageBitmap | null });
  const fieldId = useId();
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(profile.bio);
  const [color, setColor] = useState(profile.color);
  const [picture, setPicture] = useState(profile.picture);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState<PictureCrop>(DEFAULT_CROP);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [closing, setClosing] = useState(false);
  const imageUrl = picture === undefined ? accountPicture : picture ?? undefined;
  const dirty = name.trim() !== user.name || bio.trim() !== profile.bio || color !== profile.color ||
    picture !== profile.picture || bitmap !== null || uploading;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    if (!dialog || !trigger) return;
    const viewport = window.visualViewport;

    function positionPanel() {
      if (!dialog || !trigger) return;
      const anchor = trigger.getBoundingClientRect();
      const leftEdge = viewport?.offsetLeft ?? 0;
      const topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? document.documentElement.clientWidth;
      const height = viewport?.height ?? window.innerHeight;
      const rightEdge = leftEdge + width;
      const bottomEdge = topEdge + height;
      const gap = 12;

      dialog.style.maxWidth = `${Math.max(0, width - gap * 2)}px`;
      const left = getComputedStyle(trigger).direction === 'rtl' ? anchor.left : anchor.right - dialog.offsetWidth;
      const top = Math.max(topEdge + gap, Math.min(anchor.bottom + 8, bottomEdge - Math.min(250, height - gap) - gap));
      dialog.style.left = `${Math.max(leftEdge + gap, Math.min(left, rightEdge - dialog.offsetWidth - gap))}px`;
      dialog.style.top = `${top}px`;
      dialog.style.maxHeight = `${Math.max(0, bottomEdge - top - gap)}px`;
    }

    dialog.showModal();
    positionPanel();
    titleRef.current?.focus();
    window.addEventListener('resize', positionPanel);
    window.addEventListener('scroll', positionPanel, { capture: true, passive: true });
    viewport?.addEventListener('resize', positionPanel);
    viewport?.addEventListener('scroll', positionPanel);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionPanel);
    observer?.observe(trigger);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', positionPanel);
      window.removeEventListener('scroll', positionPanel, true);
      viewport?.removeEventListener('resize', positionPanel);
      viewport?.removeEventListener('scroll', positionPanel);
      dialog.close();
      if (trigger.isConnected) trigger.focus();
    };
  }, [triggerRef, language]);

  useEffect(() => {
    const uploadState = upload.current;
    return () => {
      clearTimeout(timer.current);
      uploadState.generation++;
      uploadState.bitmap?.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (bitmap && previewRef.current) drawPictureCrop(previewRef.current, bitmap, crop);
  }, [bitmap, crop]);

  useLayoutEffect(() => {
    if (confirmDiscard) keepEditingRef.current?.focus();
  }, [confirmDiscard]);

  async function choosePicture(file: File) {
    const generation = ++upload.current.generation;
    setError(null);
    setUploading(true);
    const result = await decodeProfilePicture(file);
    if (generation !== upload.current.generation) {
      if ('bitmap' in result) result.bitmap.close();
      return;
    }
    setUploading(false);
    if ('error' in result) {
      setError(`profile.${result.error}`);
      return;
    }
    upload.current.bitmap?.close();
    upload.current.bitmap = result.bitmap;
    setBitmap(result.bitmap);
    setCrop(DEFAULT_CROP);
  }

  function chooseAvatar(next: null | undefined) {
    upload.current.generation++;
    upload.current.bitmap?.close();
    upload.current.bitmap = null;
    setBitmap(null);
    setUploading(false);
    setPicture(next);
    setError(null);
  }

  function closePanel() {
    if (closing) return;
    const motionDisabled = reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (motionDisabled) {
      onClose();
      return;
    }
    setClosing(true);
    timer.current = setTimeout(onClose, 180);
  }

  function requestClose() {
    if (closing) return;
    if (!dirty) closePanel();
    else if (!confirmDiscard) {
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmDiscard(true);
    }
  }

  function keepEditing() {
    setConfirmDiscard(false);
    if (previousFocus.current && dialogRef.current?.contains(previousFocus.current)) previousFocus.current.focus();
    else titleRef.current?.focus();
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (closing || uploading || confirmDiscard) return;
    const displayName = name.trim();
    if (!displayName) {
      setError('profile.displayNameRequired');
      nameRef.current?.focus();
      return;
    }
    const uploaded = bitmap ? encodeProfilePicture(bitmap, crop) : undefined;
    if (uploaded === null) {
      setError('profile.pictureEncodeFailed');
      return;
    }
    const updated: ProfileCustomization = {
      version: 1,
      displayName: displayName === user.name ? profile.displayName : displayName,
      bio: bio.trim(),
      color,
      picture: uploaded ?? picture,
    };
    if (onSave(updated)) closePanel();
    else setError('profile.saveFailed');
  }

  const details = [
    { label: t('profile.email'), value: account?.isGuest ? t('profile.noEmail') : account?.email || t('profile.noEmail') },
    { label: t('profile.accountType'), value: t(account?.isGuest ? 'profile.guest' : 'profile.signedIn') },
    { label: t('profile.level'), value: number.format(user.level) },
    { label: t('profile.xp'), value: number.format(totalXp) },
    { label: t('profile.rank'), value: user.title },
  ];

  return (
    <dialog
      className="profile-popover"
      id={id}
      ref={dialogRef}
      aria-labelledby={`${fieldId}-title`}
      data-closing={closing || undefined}
      onClick={(event) => { if (event.target === event.currentTarget) requestClose(); }}
      onCancel={(event) => { event.preventDefault(); requestClose(); }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (confirmDiscard) keepEditing();
        else requestClose();
      }}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget && event.animationName === 'profile-exit') onClose();
      }}
    >
      <form className="profile-popover__form" onSubmit={save}>
        <header className="profile-popover__header">
          <h2 id={`${fieldId}-title`} tabIndex={-1} ref={titleRef}>{t('profile.title')}</h2>
          <button type="button" className="profile-popover__close" aria-label={t('profile.close')} onClick={requestClose}>
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="profile-popover__content">
          <div className="profile-preview">
            <ProfileAvatar
              name={name.trim() || user.name}
              picture={imageUrl}
              color={color}
              preview={bitmap ? <canvas ref={previewRef} width={160} height={160} className="user-profile-badge__avatar-img" /> : undefined}
            />
            <div className="profile-preview__copy">
              <span className="profile-preview__label">{t('profile.preview')}</span>
              <strong dir="auto">{name.trim() || user.name}</strong>
              {bio.trim() && <p dir="auto">{bio.trim()}</p>}
            </div>
          </div>

          <div className="profile-photo">
            <input
              type="file"
              aria-label={t('profile.upload')}
              accept={PICTURE_FILE_TYPES}
              hidden
              ref={fileRef}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void choosePicture(file);
              }}
            />
            <div className="profile-photo__actions">
              <button type="button" className="btn btn--outline btn--sm" onClick={() => fileRef.current?.click()}>
                {t(imageUrl || bitmap ? 'profile.replace' : 'profile.upload')}
              </button>
              {(imageUrl || bitmap) && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => chooseAvatar(null)}>{t('profile.remove')}</button>
              )}
              {accountPicture && (picture !== undefined || bitmap) && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => chooseAvatar(undefined)}>{t('profile.useAccountPhoto')}</button>
              )}
            </div>
            <span className="profile-help">
              {t('profile.pictureHelp', { limit: PICTURE_MAX_MIB })}
            </span>
            {uploading && <p className="profile-help" role="status">{t('profile.loadingPicture')}</p>}
          </div>

          {bitmap && (
            <fieldset className="profile-crop">
              <legend>{t('profile.crop')}</legend>
              {CROP_CONTROLS.map(({ key, label, min, max, step }) => (
                <label key={key}>
                  {t(label)}
                  <input
                    type="range"
                    dir="ltr"
                    min={min}
                    max={max}
                    step={step}
                    value={crop[key]}
                    onChange={(event) => {
                      const value = event.currentTarget.valueAsNumber;
                      setCrop((previous) => ({ ...previous, [key]: value }));
                    }}
                  />
                </label>
              ))}
            </fieldset>
          )}

          <fieldset className="profile-colors">
            <legend>{t('profile.avatarColor')}</legend>
            <div className="profile-colors__options">
              {AVATAR_COLORS.map((option) => (
                <label className="profile-colors__option" key={option} title={t(COLOR_KEYS[option])}>
                  <input
                    type="radio"
                    name={`${fieldId}-color`}
                    aria-label={t(COLOR_KEYS[option])}
                    checked={color === option}
                    onChange={() => setColor(option)}
                  />
                  <span data-avatar-color={option} aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>

          <label className="profile-field">
            {t('profile.displayName')}
            <input
              className="form-input"
              dir="auto"
              ref={nameRef}
              value={name}
              maxLength={DISPLAY_NAME_LIMIT}
              aria-required="true"
              aria-invalid={error === 'profile.displayNameRequired'}
              onChange={(event) => { setName(event.currentTarget.value); if (error === 'profile.displayNameRequired') setError(null); }}
            />
          </label>

          <label className="profile-field">
            {t('profile.bio')}
            <textarea
              className="form-input"
              dir="auto"
              rows={2}
              value={bio}
              maxLength={BIO_LIMIT}
              aria-describedby={`${fieldId}-bio-count`}
              onChange={(event) => setBio(event.currentTarget.value)}
            />
          </label>
          <p className="profile-help profile-bio-count" id={`${fieldId}-bio-count`}>
            {t('profile.characterCount', { used: bio.length, limit: BIO_LIMIT })}
          </p>

          <dl className="profile-details">
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd dir="auto">{value}</dd>
              </div>
            ))}
          </dl>
          <section className="profile-achievements" aria-labelledby={`${fieldId}-achievements`}>
            <h3 id={`${fieldId}-achievements`}>{t('profile.achievements')}</h3>
            {achievements.length ? (
              <ul>
                {achievements.map((achievement) => (
                  <li key={achievement}><TrophyIcon size={14} />{t(`profile.achievement.${achievement}`)}</li>
                ))}
              </ul>
            ) : <p className="profile-help">{t('profile.emptyAchievements')}</p>}
          </section>
        </div>

        <footer className="profile-popover__footer">
          {error && (
            <p className="profile-error" role="alert">
              {t(error, { limit: PICTURE_MAX_MIB })}
            </p>
          )}
          {confirmDiscard ? (
            <>
              <p className="profile-discard" role="alert">{t('profile.unsaved')}</p>
              <div className="profile-popover__buttons">
                <button type="button" className="btn btn--outline" ref={keepEditingRef} onClick={keepEditing}>{t('profile.keepEditing')}</button>
                <button type="button" className="btn btn--outline-danger" onClick={closePanel}>{t('profile.discard')}</button>
              </div>
            </>
          ) : (
            <div className="profile-popover__buttons">
              <button type="button" className="btn btn--outline" onClick={requestClose}>{t('profile.cancel')}</button>
              <button type="submit" className="btn btn--primary" disabled={uploading || closing}>{t('profile.save')}</button>
            </div>
          )}
        </footer>
      </form>
    </dialog>
  );
}
