/**
 * Centralized dynamic namespace coordinator for multi-user storage.
 *
 * Guarantees that:
 * 1. Storage services always resolve the CURRENT active user namespace.
 * 2. Unauthenticated / guest users access guest storage (or isolated guest space).
 * 3. Switching users immediately shifts the active storage namespace.
 * 4. Stale captured closures cannot accidentally write to a previous user's storage.
 */

class StorageNamespaceCoordinator {
  private currentUserId: string | null = null;
  private isGuestMode: boolean = true;
  private listeners: Set<(userId: string | null, isGuest: boolean) => void> = new Set();

  public setActiveUser(userId: string | null, isGuest: boolean = false) {
    if (this.currentUserId === userId && this.isGuestMode === isGuest) {
      return;
    }
    this.currentUserId = userId;
    this.isGuestMode = isGuest;
    this.notifyListeners();
  }

  public getActiveUserId(): string | null {
    return this.currentUserId;
  }

  public isGuest(): boolean {
    return this.isGuestMode;
  }

  /**
   * Resolves the scoped key for a given base key.
   * - Guest mode uses the canonical legacy baseKey (e.g. `recall_quest_exams_v2`).
   * - Authenticated user uses `u_${userId}_${baseKey}`.
   */
  public resolveKey(baseKey: string): string {
    if (!this.currentUserId || this.isGuestMode) {
      return baseKey;
    }
    return `u_${this.currentUserId}_${baseKey}`;
  }

  // Older backups lack an owner. Use a distinct guest prefix for new backups.
  public backupPrefix(basePrefix: string): string {
    return this.isGuestMode ? `guest_${basePrefix}` : this.resolveKey(basePrefix);
  }

  public subscribe(listener: (userId: string | null, isGuest: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      listener(this.currentUserId, this.isGuestMode);
    }
  }
}

export const storageNamespace = new StorageNamespaceCoordinator();
