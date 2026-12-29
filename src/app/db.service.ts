import { Injectable, signal } from '@angular/core';
import { DEFAULT_SETTINGS, Level, LetterProgress, Settings } from './models';

const DB_NAME = 'bibitina-lesen-lernen';
const DB_VERSION = 3;
const SETTINGS_STORE = 'settings';
const PROGRESS_STORE = 'progress';
const CUSTOM_STORE = 'customLevels';
const LETTER_STORE = 'letters';
const CUSTOM_ORDER_KEY = '__order';

/**
 * Small IndexedDB wrapper that keeps the app settings, completed levels
 * and user-created / edited levels. Frontend only – no server needed.
 */
@Injectable({ providedIn: 'root' })
export class DbService {
  readonly settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  readonly completedLevels = signal<string[]>([]);
  readonly customLevels = signal<Level[]>([]);
  /** Leitner box (0..4) per letter for the letter-training mode. */
  readonly letterBoxes = signal<Record<string, number>>({});
  readonly ready = signal(false);

  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    try {
      this.db = await this.open();
      const settings = await this.get<Settings>(SETTINGS_STORE, 'settings');
      if (settings) this.settings.set({ ...DEFAULT_SETTINGS, ...settings });
      const progress = await this.get<{ completed: string[] }>(PROGRESS_STORE, 'progress');
      if (progress) this.completedLevels.set(progress.completed ?? []);

      // Load every letter's Leitner box.
      const boxes: Record<string, number> = {};
      try {
        const tx = this.db.transaction(LETTER_STORE, 'readonly');
        const req = tx.objectStore(LETTER_STORE).openCursor();
        await new Promise<void>((resolve, reject) => {
          req.onsuccess = () => {
            const cursor = req.result;
            if (cursor) {
              boxes[String(cursor.key)] = (cursor.value as LetterProgress).box ?? 0;
              cursor.continue();
            } else {
              resolve();
            }
          };
          req.onerror = () => reject(req.error);
        });
      } catch {
        // store may be missing in old databases – ignore
      }
      this.letterBoxes.set(boxes);

      // Rebuild the custom level list in the stored order.
      const order = (await this.get<string[]>(CUSTOM_STORE, CUSTOM_ORDER_KEY)) ?? [];
      const custom: Level[] = [];
      for (const id of order) {
        const level = await this.get<Level>(CUSTOM_STORE, id);
        if (level) custom.push(level);
      }
      this.customLevels.set(custom);
    } catch (err) {
      console.warn('IndexedDB nicht verfügbar, Daten bleiben nur für diese Sitzung.', err);
    } finally {
      this.ready.set(true);
    }
  }

  async saveSettings(settings: Settings): Promise<void> {
    this.settings.set({ ...settings });
    await this.put(SETTINGS_STORE, 'settings', settings).catch(() => undefined);
  }

  async markLevelCompleted(levelId: string): Promise<void> {
    const completed = this.completedLevels();
    if (completed.includes(levelId)) return;
    const next = [...completed, levelId];
    this.completedLevels.set(next);
    await this.put(PROGRESS_STORE, 'progress', { completed: next }).catch(() => undefined);
  }

  /** Stores the new Leitner box for one letter. */
  async saveLetterBox(letter: string, box: number): Promise<void> {
    this.letterBoxes.update((b) => ({ ...b, [letter]: box }));
    await this.put(LETTER_STORE, letter, { box } satisfies LetterProgress).catch(() => undefined);
  }

  /** Deletes every saved game data: settings, progress, custom levels, letter boxes. */
  async clearAll(): Promise<void> {
    this.settings.set({ ...DEFAULT_SETTINGS });
    this.completedLevels.set([]);
    this.customLevels.set([]);
    this.letterBoxes.set({});
    if (!this.db) return;
    const tx = this.db.transaction(
      [SETTINGS_STORE, PROGRESS_STORE, CUSTOM_STORE, LETTER_STORE],
      'readwrite',
    );
    tx.objectStore(SETTINGS_STORE).clear();
    tx.objectStore(PROGRESS_STORE).clear();
    tx.objectStore(CUSTOM_STORE).clear();
    tx.objectStore(LETTER_STORE).clear();
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }).catch(() => undefined);
  }

  async saveCustomLevel(level: Level): Promise<void> {
    const current = this.customLevels();
    const exists = current.some((l) => l.id === level.id);
    const next = exists
      ? current.map((l) => (l.id === level.id ? level : l))
      : [...current, level];
    this.customLevels.set(next);
    await this.put(CUSTOM_STORE, level.id, level).catch(() => undefined);
    await this.put(
      CUSTOM_STORE,
      CUSTOM_ORDER_KEY,
      next.map((l) => l.id),
    ).catch(() => undefined);
  }

  async deleteCustomLevel(id: string): Promise<void> {
    const next = this.customLevels().filter((l) => l.id !== id);
    this.customLevels.set(next);
    await this.del(CUSTOM_STORE, id).catch(() => undefined);
    await this.put(
      CUSTOM_STORE,
      CUSTOM_ORDER_KEY,
      next.map((l) => l.id),
    ).catch(() => undefined);
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SETTINGS_STORE)) db.createObjectStore(SETTINGS_STORE);
        if (!db.objectStoreNames.contains(PROGRESS_STORE)) db.createObjectStore(PROGRESS_STORE);
        if (!db.objectStoreNames.contains(CUSTOM_STORE)) db.createObjectStore(CUSTOM_STORE);
        if (!db.objectStoreNames.contains(LETTER_STORE)) db.createObjectStore(LETTER_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  private get<T>(store: string, key: string): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  private put(store: string, key: string, value: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private del(store: string, key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}
