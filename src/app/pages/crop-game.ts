import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService } from '../db.service';
import { LevelService } from '../level.service';
import { CropTaskMode, Level, WordEntry, displayWord } from '../models';

type TaskType = 'word' | 'letter' | 'type';

interface Question {
  entry: WordEntry;
  type: TaskType;
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const LETTER_POOL = 'BCDFGKLMNPRSTWZ';

@Component({
  selector: 'app-crop-game',
  imports: [RouterLink],
  templateUrl: './crop-game.html',
  styleUrl: './crop-game.scss',
})
export class CropGame implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly levelService = inject(LevelService);
  private readonly db = inject(DbService);

  readonly level = signal<Level | null>(null);
  readonly questions = signal<Question[]>([]);
  readonly index = signal(0);
  readonly choices = signal<string[]>([]);
  readonly wrongChoice = signal<string | null>(null);
  readonly correct = signal(false);
  readonly typed = signal('');
  readonly typedWrong = signal(false);
  readonly error = signal<string | null>(null);

  readonly caps = () => this.db.settings().capitalLetters;
  readonly cropMode = () => this.db.settings().cropTaskMode;

  readonly current = computed(() => this.questions()[this.index()] ?? null);
  readonly done = computed(
    () => this.questions().length > 0 && this.index() >= this.questions().length,
  );
  readonly currentDisplay = computed(() => {
    const q = this.current();
    return q ? displayWord(q.entry.word, this.caps()) : '';
  });

  /** Current viewport size, so the crop can be scaled to fit without scrolling */
  private readonly viewport = signal({ w: window.innerWidth, h: window.innerHeight });

  /** CSS for the zoomed crop of the current word's box */
  readonly cropStyle = computed(() => {
    const q = this.current();
    if (!q) return {};
    const { x, y, w, h } = q.entry.box;
    const sizeX = Math.min(100 / Math.max(w, 0.02), 2000);
    const sizeY = Math.min(100 / Math.max(h, 0.02), 2000);
    const posX = w >= 1 ? 0 : (x / (1 - w)) * 100;
    const posY = h >= 1 ? 0 : (y / (1 - h)) * 100;
    return {
      'background-image': `url("${this.level()!.image.src}")`,
      'background-size': `${sizeX}% ${sizeY}%`,
      'background-position': `${posX}% ${posY}%`,
      'aspect-ratio': `${Math.max(w, 0.05)} / ${Math.max(h, 0.05)}`,
      'width': `${this.cropWidth(w, h)}px`,
    };
  });

  /** Crop width so that the whole page fits into the viewport without vertical scrolling */
  private cropWidth(w: number, h: number): number {
    const { w: vw, h: vh } = this.viewport();
    const ratio = Math.max(w, 0.05) / Math.max(h, 0.05);
    const maxWidth = Math.min(480, vw - 2 * 16 - 8);
    const availableHeight = Math.max(vh - 580, 120);
    return Math.round(Math.max(120, Math.min(maxWidth, availableHeight * ratio)));
  }

  async ngOnInit(): Promise<void> {
    window.addEventListener('resize', this.onResize);
    const id = this.route.snapshot.paramMap.get('id');
    try {
      const found = await this.levelService.getLevel(id ?? '');
      if (found) {
        this.level.set(found.level);
        this.startRound();
        return;
      }
      this.error.set('Dieses Spiel wurde nicht gefunden.');
    } catch (err) {
      console.error(err);
      this.error.set('Das Spiel konnte nicht geladen werden.');
    }
  }

  private readonly onResize = (): void =>
    this.viewport.set({ w: window.innerWidth, h: window.innerHeight });

  startRound(): void {
    const level = this.level();
    if (!level) return;
    const mode = this.cropMode();
    const entries = shuffled(level.words);
    const cycle: TaskType[] = ['word', 'letter', 'type'];
    const questions = entries.map((entry, i) => ({
      entry,
      type:
        mode === 'mixed'
          ? cycle[i % cycle.length]
          : (mode as TaskType),
    }));
    this.questions.set(questions);
    this.index.set(0);
    this.prepareQuestion();
  }

  prepareQuestion(): void {
    const q = this.current();
    if (!q) return;
    this.typed.set('');
    this.typedWrong.set(false);
    this.wrongChoice.set(null);
    this.correct.set(false);

    const level = this.level()!;
    if (q.type === 'word') {
      const distractors = shuffled(level.words.filter((w) => w.word !== q.entry.word))
        .slice(0, 3)
        .map((w) => displayWord(w.word, this.caps()));
      this.choices.set(shuffled([displayWord(q.entry.word, this.caps()), ...distractors]));
    } else if (q.type === 'letter') {
      const first = q.entry.word[0].toUpperCase();
      const pool = shuffled(
        (LETTER_POOL + level.words.map((w) => w.word[0].toUpperCase()).join(''))
          .split('')
          .filter((l) => l !== first),
      );
      const distractors = [...new Set(pool)].slice(0, 3);
      this.choices.set(shuffled([first, ...distractors]));
    }
  }

  choose(choice: string): void {
    const q = this.current();
    if (!q || this.correct() || this.wrongChoice()) return;
    const answer =
      q.type === 'letter'
        ? q.entry.word[0].toUpperCase()
        : displayWord(q.entry.word, this.caps());
    if (choice === answer) {
      this.correct.set(true);
      setTimeout(() => this.next(), 1000);
    } else {
      this.wrongChoice.set(choice);
      setTimeout(() => this.wrongChoice.set(null), 700);
    }
  }

  onTyped(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
  }

  checkTyped(): void {
    const q = this.current();
    if (!q || this.correct()) return;
    const normalize = (s: string) => s.trim().toUpperCase();
    if (normalize(this.typed()) === normalize(q.entry.word)) {
      this.correct.set(true);
      setTimeout(() => this.next(), 1000);
    } else {
      this.typedWrong.set(true);
      setTimeout(() => this.typedWrong.set(false), 700);
    }
  }

  next(): void {
    this.index.update((i) => i + 1);
    if (!this.done()) {
      this.prepareQuestion();
    } else {
      void this.db.markLevelCompleted(this.level()!.id);
    }
  }
}
// fit-check
