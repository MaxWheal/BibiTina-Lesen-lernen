import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DbService } from '../db.service';
import { LevelService } from '../level.service';
import { Box, LETTERS, LOOKALIKES, displayWord } from '../models';

type TaskType = 'match' | 'word';

interface Task {
  letter: string;
  type: TaskType;
  /** letter choices for 'match' tasks */
  choices: string[];
  /** word choices (with picture) for 'word' tasks */
  wordChoices: WordChoice[];
}

/** A level word together with the picture and box it belongs to. */
interface WordChoice {
  word: string;
  imageSrc: string;
  box: Box;
}

const MAX_BOX = 4;
const TASKS_PER_SESSION = 8;

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

@Component({
  selector: 'app-letter-game',
  imports: [RouterLink],
  templateUrl: './letter-game.html',
  styleUrl: './letter-game.scss',
})
export class LetterGame implements OnInit {
  private readonly levelService = inject(LevelService);
  private readonly db = inject(DbService);

  /** view: overview grid or a running training session */
  readonly view = signal<'overview' | 'session'>('overview');
  readonly tasks = signal<Task[]>([]);
  readonly index = signal(0);
  readonly showCard = signal(false); // learning card before the first task of a letter
  readonly wrongChoice = signal<string | null>(null);
  readonly correct = signal(false);
  readonly error = signal<string | null>(null);

  /** Overview: tap a letter to see its example word ("B wie Ball"). */
  readonly tapped = signal<string | null>(null);

  /** Every word of every available level, with its picture crop. */
  private entries: WordChoice[] = [];

  /** Letters that actually occur in the available levels, in A–Z order. */
  readonly letters = signal<string[]>([]);
  readonly maxBox = MAX_BOX;

  readonly caps = () => this.db.settings().capitalLetters;
  readonly boxes = () => this.db.letterBoxes();

  readonly current = computed(() => this.tasks()[this.index()] ?? null);
  readonly done = computed(
    () => this.tasks().length > 0 && this.index() >= this.tasks().length,
  );

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const loaded = await this.levelService.getLevels();
      this.entries = loaded.flatMap(({ level }) =>
        level.words.map((w) => ({
          word: w.word,
          imageSrc: level.image.src,
          box: w.box,
        })),
      );
      const firsts = [...new Set(this.entries.map((e) => e.word[0].toUpperCase()))];
      this.letters.set(LETTERS.filter((l) => firsts.includes(l)));
    } catch (err) {
      console.error(err);
      this.error.set('Die Wörter konnten nicht geladen werden.');
    }
  }

  stars(letter: string): number {
    return this.boxes()[letter] ?? 0;
  }

  /** Example word for the overview ("B wie Ball") – from the levels. */
  exampleFor(letter: string): WordChoice | undefined {
    return this.entries.find((e) => e.word[0].toUpperCase() === letter);
  }

  exampleDisplay(choice: WordChoice | undefined): string {
    return choice ? displayWord(choice.word, this.caps()) : '';
  }

  tapLetter(letter: string): void {
    this.tapped.set(letter);
  }

  /** CSS for a small picture crop of a word's box. */
  thumbStyle(choice: WordChoice): Record<string, string> {
    const { x, y, w, h } = choice.box;
    const sizeX = Math.min(100 / Math.max(w, 0.02), 2000);
    const sizeY = Math.min(100 / Math.max(h, 0.02), 2000);
    const posX = w >= 1 ? 0 : (x / (1 - w)) * 100;
    const posY = h >= 1 ? 0 : (y / (1 - h)) * 100;
    return {
      'background-image': `url("${choice.imageSrc}")`,
      'background-size': `${sizeX}% ${sizeY}%`,
      'background-position': `${posX}% ${posY}%`,
    };
  }

  /** Starts a training session with the weakest letters first. */
  startTraining(): void {
    const available = this.letters();
    const ranked = available
      .map((letter) => ({ letter, box: this.boxes()[letter] ?? 0 }))
      // newest letters (box 0) and weak letters come first, safe ones last
      .sort((a, b) => a.box - b.box || Math.random() - 0.5);

    const weak = ranked.filter((l) => l.box < MAX_BOX);
    const known = ranked.filter((l) => l.box >= MAX_BOX);
    const picked = [
      ...shuffled(weak),
      ...shuffled(known).slice(0, 1),
    ].slice(0, TASKS_PER_SESSION);

    const types: TaskType[] = ['match', 'word'];
    const tasks = picked.map((l, i) =>
      this.buildTask(l.letter, types[i % types.length]),
    );
    this.tasks.set(tasks);
    this.index.set(0);
    this.view.set('session');
    this.prepareTask();
  }

  private buildTask(letter: string, type: TaskType): Task {
    if (type === 'word') {
      return { letter, type, choices: [], wordChoices: this.wordChoices(letter) };
    }
    const others = shuffled(
      ((LOOKALIKES[letter] ?? '') + LETTERS.join(''))
        .split('')
        .filter((l) => l !== letter),
    );
    const distractors = [...new Set(others)].slice(0, 3);
    return {
      letter,
      type,
      choices: shuffled([letter, ...distractors]),
      wordChoices: [],
    };
  }

  /** A level entry starting with the letter. */
  private entryFor(letter: string): WordChoice {
    const candidates = this.entries.filter(
      (e) => e.word[0].toUpperCase() === letter,
    );
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private wordChoices(letter: string): WordChoice[] {
    const correct = this.entryFor(letter);
    const distractors = shuffled(
      this.entries.filter((e) => e.word[0].toUpperCase() !== letter),
    ).slice(0, 3);
    return shuffled([correct, ...distractors]);
  }

  prepareTask(): void {
    const t = this.current();
    if (!t) return;
    this.wrongChoice.set(null);
    this.correct.set(false);
    // New letters (box 0) first get a learning card.
    this.showCard.set((this.boxes()[t.letter] ?? 0) === 0);
  }

  continueAfterCard(): void {
    this.showCard.set(false);
  }

  choose(choice: string): void {
    const t = this.current();
    if (!t || this.correct() || this.wrongChoice()) return;
    if (choice === t.letter) {
      this.correct.set(true);
      setTimeout(() => this.next(true), 1100);
    } else {
      this.wrongChoice.set(choice);
      setTimeout(() => this.wrongChoice.set(null), 900);
    }
  }

  chooseWord(choice: WordChoice): void {
    const t = this.current();
    if (!t || this.correct() || this.wrongChoice()) return;
    if (choice.word[0].toUpperCase() === t.letter) {
      this.correct.set(true);
      setTimeout(() => this.next(true), 1100);
    } else {
      this.wrongChoice.set(choice.word);
      setTimeout(() => this.wrongChoice.set(null), 900);
    }
  }

  next(wasCorrect: boolean): void {
    const t = this.current();
    if (t) {
      const old = this.boxes()[t.letter] ?? 0;
      const box = wasCorrect ? Math.min(old + 1, MAX_BOX) : 0;
      void this.db.saveLetterBox(t.letter, box);
    }
    this.index.update((i) => i + 1);
    if (!this.done()) {
      this.prepareTask();
    }
  }

  backToOverview(): void {
    this.view.set('overview');
    this.tasks.set([]);
    this.index.set(0);
  }
}
