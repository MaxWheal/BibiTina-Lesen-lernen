import { Injectable, inject } from '@angular/core';
import { Level, LevelsManifest, LoadedLevel } from './models';
import { DbService } from './db.service';

/**
 * Loads built-in levels from JSON (public/levels/levels.json + the files it
 * lists) and merges them with user-created / edited levels from IndexedDB.
 * A custom level with the same id as a built-in level overrides it; custom
 * levels with new ids are appended. No source changes are needed to add
 * levels at runtime.
 */
@Injectable({ providedIn: 'root' })
export class LevelService {
  private readonly db = inject(DbService);
  private cache = new Map<string, Level>();

  async loadManifest(): Promise<string[]> {
    const res = await fetch('levels/levels.json');
    const manifest = (await res.json()) as LevelsManifest;
    return manifest.levels;
  }

  async loadLevel(path: string): Promise<Level> {
    const cached = this.cache.get(path);
    if (cached) return cached;
    const res = await fetch(path);
    const level = (await res.json()) as Level;
    this.cache.set(path, level);
    return level;
  }

  /** All built-in + custom levels, customs merging over built-ins by id. */
  async getLevels(): Promise<LoadedLevel[]> {
    const paths = await this.loadManifest();
    const builtins = await Promise.all(
      paths.map<Promise<LoadedLevel>>(async (p) => ({
        level: await this.loadLevel(p),
        source: 'builtin',
      })),
    );
    const map = new Map<string, LoadedLevel>();
    for (const b of builtins) map.set(b.level.id, b);
    for (const c of this.db.customLevels()) map.set(c.id, { level: c, source: 'custom' });
    return [...map.values()];
  }

  async getLevel(id: string): Promise<LoadedLevel | undefined> {
    const all = await this.getLevels();
    return all.find((l) => l.level.id === id);
  }
}
