export interface Box {
  /** left edge, relative to image width (0..1) */
  x: number;
  /** top edge, relative to image height (0..1) */
  y: number;
  /** width, relative to image width (0..1) */
  w: number;
  /** height, relative to image height (0..1) */
  h: number;
}

export interface WordEntry {
  word: string;
  box: Box;
}

export interface LevelImage {
  /** relative path under the app root or a full external URL */
  src: string;
  credit?: string;
}

export interface Level {
  id: string;
  title: string;
  image: LevelImage;
  words: WordEntry[];
}

export interface LevelsManifest {
  levels: string[];
}

/** Where a level originates: built-in JSON or user-created (IndexedDB). */
export type LevelSource = 'builtin' | 'custom';

export interface LoadedLevel {
  level: Level;
  source: LevelSource;
}

export type CropTaskMode = 'mixed' | 'word' | 'letter' | 'type';

export interface Settings {
  /** Show every word in CAPITAL LETTERS only */
  capitalLetters: boolean;
  /** Which task type the "Bildausschnitt" game asks */
  cropTaskMode: CropTaskMode;
}

export const DEFAULT_SETTINGS: Settings = {
  capitalLetters: true,
  cropTaskMode: 'mixed',
};

/** Converts a word for display, honouring the capital-letters setting. */
export function displayWord(word: string, capitalLetters: boolean): string {
  return capitalLetters ? word.toUpperCase() : word;
}
