import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { DbService } from '../db.service';
import { LevelService } from '../level.service';
import { Level, WordEntry, displayWord } from '../models';

interface BoardWord {
  entry: WordEntry;
  found: boolean;
}

@Component({
  selector: 'app-find-game',
  imports: [RouterLink],
  templateUrl: './find-game.html',
  styleUrl: './find-game.scss',
})
export class FindGame implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly levelService = inject(LevelService);
  private readonly db = inject(DbService);

  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');

  readonly level = signal<Level | null>(null);
  readonly boardWords = signal<BoardWord[]>([]);
  readonly current = signal<WordEntry | null>(null);
  readonly feedback = signal<'none' | 'hit' | 'miss'>('none');
  readonly error = signal<string | null>(null);

  readonly currentDisplay = computed(() =>
    this.current() ? displayWord(this.current()!.word, this.caps()) : '',
  );
  readonly foundCount = computed(() => this.boardWords().filter((w) => w.found).length);
  readonly totalCount = computed(() => this.boardWords().length);
  readonly allFound = computed(
    () => this.totalCount() > 0 && this.foundCount() === this.totalCount(),
  );
  readonly foundDisplayList = computed(() =>
    this.boardWords()
      .filter((w) => w.found)
      .map((w) => displayWord(w.entry.word, this.caps())),
  );

  readonly caps = () => this.db.settings().capitalLetters;

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    try {
      const found = await this.levelService.getLevel(id ?? '');
      if (found) {
        const level = found.level;
        this.level.set(level);
        // Fewest letters first: easy wins build confidence.
        const words = [...level.words].sort((a, b) => a.word.length - b.word.length);
        this.boardWords.set(words.map((entry) => ({ entry, found: false })));
        this.current.set(words[0] ?? null);
        return;
      }
      this.error.set('Dieses Spiel wurde nicht gefunden.');
    } catch (err) {
      console.error(err);
      this.error.set('Das Spiel konnte nicht geladen werden.');
    }
  }

  onBoardClick(event: MouseEvent | TouchEvent): void {
    if (this.feedback() === 'hit' || this.allFound() || !this.current()) return;
    const rect = this.board().nativeElement.getBoundingClientRect();
    const point = 'touches' in event ? event.changedTouches[0] : event;
    const relX = (point.clientX - rect.left) / rect.width;
    const relY = (point.clientY - rect.top) / rect.height;
    const target = this.current()!;
    const pad = 0.015; // a little tolerance for small fingers
    const hit =
      relX >= target.box.x - pad &&
      relX <= target.box.x + target.box.w + pad &&
      relY >= target.box.y - pad &&
      relY <= target.box.y + target.box.h + pad;
    this.feedback.set(hit ? 'hit' : 'miss');
    if (hit) {
      this.boardWords.update((words) =>
        words.map((w) => (w.entry === target ? { ...w, found: true } : w)),
      );
      const next = this.boardWords().find((w) => !w.found);
      if (next) {
        setTimeout(() => {
          this.current.set(next.entry);
          this.feedback.set('none');
        }, 900);
      } else {
        setTimeout(() => {
          this.current.set(null);
          this.feedback.set('none');
          void this.db.markLevelCompleted(this.level()!.id);
        }, 900);
      }
    } else {
      setTimeout(() => this.feedback.set('none'), 500);
    }
  }
}
