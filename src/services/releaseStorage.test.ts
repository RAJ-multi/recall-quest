// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest';
import { resetAllAppData } from './dataTransferService.ts';
import { CORRUPTED_BACKUP_KEY_PREFIX, EXAM_STORAGE_KEY, loadStoredExams } from './examStorage.ts';
import { storageNamespace } from './storageNamespace.ts';

beforeEach(() => {
  localStorage.clear();
  storageNamespace.setActiveUser(null, true);
});

const MIGRATION_BACKUP_PREFIX = 'recall_quest_migration_backup_';

describe('local reset', () => {
  it('deletes migrated data and identifiable backups for only the active profile', () => {
    const migrationKey = `u_account_${MIGRATION_BACKUP_PREFIX}old-import`;
    localStorage.setItem(migrationKey, JSON.stringify({ [EXAM_STORAGE_KEY]: '["guest exam"]' }));
    localStorage.setItem(`u_account_${EXAM_STORAGE_KEY}`, '["guest exam"]');

    storageNamespace.setActiveUser('account');
    const examKey = storageNamespace.resolveKey(EXAM_STORAGE_KEY);
    expect(localStorage.getItem(examKey)).toBe('["guest exam"]');
    localStorage.setItem(examKey, '{');
    const { corruptedBackupKey } = loadStoredExams();
    expect(corruptedBackupKey).toMatch(/^u_account_/);
    const otherProfileKeys = [
      `u_other_${CORRUPTED_BACKUP_KEY_PREFIX}legacy`,
      `guest_${CORRUPTED_BACKUP_KEY_PREFIX}recent`,
      `${CORRUPTED_BACKUP_KEY_PREFIX}unowned`,
      `${MIGRATION_BACKUP_PREFIX}unowned`,
      'supabase-auth-session-fixture',
    ];
    for (const key of otherProfileKeys) localStorage.setItem(key, 'preserve');

    expect(resetAllAppData()).toBe(true);
    expect(localStorage.getItem(examKey)).toBeNull();
    expect(localStorage.getItem(migrationKey)).toBeNull();
    expect(localStorage.getItem(corruptedBackupKey!)).toBeNull();
    for (const key of otherProfileKeys) expect(localStorage.getItem(key)).toBe('preserve');
  });
});
