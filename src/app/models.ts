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

/* ------------------------------------------------------------------ */
/* Buchstaben-Training (letter learning mode)                          */
/* ------------------------------------------------------------------ */

/** All uppercase letters the training works with. */
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Letters that look similar in capital writing – distractors for the
 * "which letter is it?" tasks (visual discrimination).
 */
export const LOOKALIKES: Record<string, string> = {
  A: 'HNOV', B: 'PRDE', C: 'GOQU', D: 'PBOQ', E: 'FLTB', F: 'EPTT',
  G: 'CQOS', H: 'ANMO', I: 'JLT', J: 'ILT', K: 'XRF', L: 'IJT',
  M: 'NWHA', N: 'MWZH', O: 'QCGD', P: 'BRDF', Q: 'OCGD', R: 'BPKE',
  S: 'ZB', T: 'ILJF', U: 'VWO', V: 'UWO', W: 'MVNU', X: 'KY',
  Y: 'XV', Z: 'SN',
};

/**
 * A simple German example word per letter ("A wie Auto") that is
 * always available, even without any level words.
 */
export const LETTER_EXAMPLES: Record<string, string> = {
  A: 'Auto', B: 'Ball', C: 'Clown', D: 'Dach', E: 'Elefant', F: 'Fisch',
  G: 'Gabel', H: 'Haus', I: 'Igel', J: 'Joghurt', K: 'Katze', L: 'Löwe',
  M: 'Mond', N: 'Nase', O: 'Ofen', P: 'Pferd', Q: 'Qualle', R: 'Rose',
  S: 'Sonne', T: 'Tisch', U: 'Uhr', V: 'Vogel', W: 'Wolke',
  X: 'Xylophon', Y: 'Yak', Z: 'Zebra',
};

/** Mastery of a single letter (Leitner box 0 = new/weak … 4 = safe). */
export interface LetterProgress {
  box: number;
}
