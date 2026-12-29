import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DbService } from '../db.service';
import { CropTaskMode, Settings } from '../models';

@Component({
  selector: 'app-settings',
  imports: [RouterLink],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class SettingsPage {
  private readonly db = inject(DbService);

  readonly settings = this.db.settings;
  readonly saved = signal(false);
  readonly cleared = signal(false);

  readonly cropModes: { value: CropTaskMode; label: string }[] = [
    { value: 'mixed', label: 'Abwechselnd (empfohlen)' },
    { value: 'word', label: 'Wort aussuchen' },
    { value: 'letter', label: 'Anfangsbuchstabe wählen' },
    { value: 'type', label: 'Wort eintippen (schwer)' },
  ];

  readonly letterStats = computed(() => {
    const boxes = Object.entries(this.db.letterBoxes());
    const mastered = boxes.filter(([, b]) => b >= 4).map(([l]) => l).sort();
    const learning = boxes.filter(([, b]) => b > 0 && b < 4).map(([l]) => l).sort();
    return {
      trained: boxes.length,
      mastered,
      learning,
    };
  });

  toggleCaps(): void {
    this.save({ ...this.settings(), capitalLetters: !this.settings().capitalLetters });
  }

  setCropMode(mode: string): void {
    this.save({ ...this.settings(), cropTaskMode: mode as CropTaskMode });
  }

  async clearData(): Promise<void> {
    if (!confirm('Wirklich ALLE Daten löschen? Geschaffte Spiele, Sterne, eigene Bilder und Einstellungen werden entfernt.')) {
      return;
    }
    await this.db.clearAll();
    this.cleared.set(true);
  }

  private async save(settings: Settings): Promise<void> {
    await this.db.saveSettings(settings);
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 1500);
  }
}
