import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LevelService } from '../level.service';
import { DbService } from '../db.service';
import { Level, LevelSource, displayWord } from '../models';

interface LevelCard {
  level: Level;
  source: LevelSource;
  completed: boolean;
  /** a few sample words shown on the card */
  sampleWords: string[];
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage implements OnInit {
  private readonly levelService = inject(LevelService);
  private readonly db = inject(DbService);

  readonly cards = signal<LevelCard[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly caps = () => this.db.settings().capitalLetters;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const levels = await this.levelService.getLevels();
      const completed = this.db.completedLevels();
      this.cards.set(
        levels.map(({ level, source }) => ({
          level,
          source,
          completed: completed.includes(level.id),
          sampleWords: level.words.slice(0, 4).map((w) => displayWord(w.word, this.caps())),
        })),
      );
      this.loading.set(false);
    } catch (err) {
      console.error(err);
      this.error.set('Die Spiele konnten nicht geladen werden.');
      this.loading.set(false);
    }
  }
}
