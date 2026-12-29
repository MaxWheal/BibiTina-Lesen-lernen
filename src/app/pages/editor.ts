import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DbService } from '../db.service';
import { LevelService } from '../level.service';
import { Box, Level, LevelSource, LoadedLevel } from '../models';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
function deepClone(level: Level): Level {
  return JSON.parse(JSON.stringify(level)) as Level;
}

interface DragState {
  type: 'move' | 'resize';
  idx: number;
  startClientX: number;
  startClientY: number;
  startBox: Box;
  rect: DOMRect;
}

/** The built-in Wimmelbilder, offered as a starting point for new levels. */
const LOCAL_IMAGES = [
  'wimmelbilder/wettreiten.jpeg',
  'wimmelbilder/steinbruch.jpeg',
  'wimmelbilder/schlossFalkenstein.jpeg',
  'wimmelbilder/scheune.jpeg',
  'wimmelbilder/reitplatz.jpeg',
  'wimmelbilder/pusta.jpeg',
  'wimmelbilder/mühle.jpeg',
  'wimmelbilder/martinshof.jpeg',
  'wimmelbilder/ausritt.jpeg',
  'wimmelbilder/felix-geburt.jpeg',
];

@Component({
  selector: 'app-editor',
  imports: [RouterLink],
  templateUrl: './editor.html',
  styleUrl: './editor.scss',
})
export class EditorPage implements OnInit {
  private readonly db = inject(DbService);
  private readonly levelService = inject(LevelService);

  private readonly overlayEl = viewChild.required<ElementRef<HTMLElement>>('overlay');

  readonly list = signal<LoadedLevel[]>([]);
  readonly editing = signal<Level | null>(null);
  readonly selectedIdx = signal<number | null>(null);
  readonly imageSrcInput = signal('');
  readonly message = signal<string | null>(null);
  readonly listMessage = signal<string | null>(null);

  readonly localImages = LOCAL_IMAGES;

  readonly boxFields: {
    key: keyof Box;
    label: string;
    min: number;
    max: number;
    step: number;
  }[] = [
    { key: 'x', label: 'X (links)', min: 0, max: 1, step: 0.01 },
    { key: 'y', label: 'Y (oben)', min: 0, max: 1, step: 0.01 },
    { key: 'w', label: 'Breite', min: 0.02, max: 1, step: 0.01 },
    { key: 'h', label: 'Höhe', min: 0.02, max: 1, step: 0.01 },
  ];

  readonly selWord = computed(() => {
    const lv = this.editing();
    const idx = this.selectedIdx();
    return lv && idx !== null ? lv.words[idx] : null;
  });
  readonly selBox = computed(() => this.selWord()?.box ?? null);
  readonly currentSource = computed<LevelSource>(() => {
    const id = this.editing()?.id;
    return this.list().find((l) => l.level.id === id)?.source ?? 'custom';
  });

  private dragRef: DragState | null = null;

  private readonly onMove = (e: PointerEvent) => {
    const d = this.dragRef;
    if (!d) return;
    const dx = (e.clientX - d.startClientX) / d.rect.width;
    const dy = (e.clientY - d.startClientY) / d.rect.height;
    if (d.type === 'move') {
      this.patchBox(d.idx, {
        x: round3(clamp(d.startBox.x + dx, 0, 1 - d.startBox.w)),
        y: round3(clamp(d.startBox.y + dy, 0, 1 - d.startBox.h)),
      });
    } else {
      this.patchBox(d.idx, {
        w: round3(clamp(d.startBox.w + dx, 0.02, 1 - d.startBox.x)),
        h: round3(clamp(d.startBox.h + dy, 0.02, 1 - d.startBox.y)),
      });
    }
  };

  private readonly onUp = () => {
    this.dragRef = null;
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  };

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  private async reload(): Promise<void> {
    this.list.set(await this.levelService.getLevels());
  }

  // ---- list ----

  startNew(): void {
    const id = `custom-${Date.now()}`;
    this.editing.set({
      id,
      title: 'Neues Bild',
      image: { src: LOCAL_IMAGES[0], credit: '' },
      words: [],
    });
    this.imageSrcInput.set(LOCAL_IMAGES[0]);
    this.selectedIdx.set(null);
    this.message.set(null);
  }

  editLevel(level: Level): void {
    this.editing.set(deepClone(level));
    this.imageSrcInput.set(level.image.src);
    this.selectedIdx.set(null);
    this.message.set(null);
  }

  cancel(): void {
    this.editing.set(null);
    this.selectedIdx.set(null);
    this.message.set(null);
  }

  confirmDelete(): void {
    const lv = this.editing();
    if (!lv) return;
    if (window.confirm('Dieses Bild wirklich löschen?')) {
      void this.deleteCustom(lv.id);
    }
  }

  private async deleteCustom(id: string): Promise<void> {
    await this.db.deleteCustomLevel(id);
    this.editing.set(null);
    this.selectedIdx.set(null);
    this.message.set(null);
    await this.reload();
  }

  // ---- level fields ----

  setTitle(value: string): void {
    const lv = this.editing();
    if (lv) this.editing.set({ ...lv, title: value });
  }

  applyImageUrl(): void {
    const lv = this.editing();
    if (!lv) return;
    this.editing.set({ ...lv, image: { ...lv.image, src: this.imageSrcInput().trim(), credit: '' } });
  }

  setImageLocal(path: string): void {
    const lv = this.editing();
    if (!lv) return;
    this.editing.set({ ...lv, image: { ...lv.image, src: path, credit: '' } });
    this.imageSrcInput.set(path);
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lv = this.editing();
      if (!lv) return;
      this.editing.set({
        ...lv,
        image: { ...lv.image, src: String(reader.result), credit: file.name },
      });
      this.imageSrcInput.set('');
    };
    reader.readAsDataURL(file);
  }

  // ---- words & boxes ----

  addBox(x: number, y: number): void {
    const lv = this.editing();
    if (!lv) return;
    const words = [...lv.words, { word: '', box: { x, y, w: 0.08, h: 0.08 } }];
    this.editing.set({ ...lv, words });
    this.selectedIdx.set(words.length - 1);
  }

  /** Duplicates a box (with its word), slightly offset so both stay visible. */
  duplicateBox(idx: number): void {
    const lv = this.editing();
    if (!lv) return;
    const src = lv.words[idx];
    if (!src) return;
    const offset = 0.02;
    const clone = {
      word: src.word,
      box: {
        ...src.box,
        x: round3(clamp(src.box.x + offset, 0, 1 - src.box.w)),
        y: round3(clamp(src.box.y + offset, 0, 1 - src.box.h)),
      },
    };
    const words = [...lv.words.slice(0, idx + 1), clone, ...lv.words.slice(idx + 1)];
    this.editing.set({ ...lv, words });
    this.selectedIdx.set(idx + 1);
  }

  patchWord(idx: number, word: string): void {
    const lv = this.editing();
    if (!lv) return;
    this.editing.set({
      ...lv,
      words: lv.words.map((w, i) => (i === idx ? { ...w, word } : w)),
    });
  }

  patchBox(idx: number, patch: Partial<Box>): void {
    const lv = this.editing();
    if (!lv) return;
    this.editing.set({
      ...lv,
      words: lv.words.map((w, i) =>
        i === idx ? { ...w, box: { ...w.box, ...patch } } : w,
      ),
    });
  }

  setBoxNum(idx: number, key: keyof Box, value: string): void {
    const num = parseFloat(value);
    if (Number.isNaN(num)) return;
    const field = this.boxFields.find((f) => f.key === key);
    const v = round3(clamp(num, field?.min ?? 0, field?.max ?? 1));
    this.patchBox(idx, { [key]: v } as Partial<Box>);
  }

  deleteBox(idx: number): void {
    const lv = this.editing();
    if (!lv) return;
    this.editing.set({ ...lv, words: lv.words.filter((_, i) => i !== idx) });
    this.selectedIdx.update((sel) => {
      if (sel === null) return null;
      if (sel === idx) return null;
      return sel > idx ? sel - 1 : sel;
    });
  }

  // ---- pointer interactions ----

  onOverlayDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    const rect = this.overlayEl().nativeElement.getBoundingClientRect();
    // Center the new box on the click position, not with its corner there.
    const size = 0.08;
    const x = round3(clamp((e.clientX - rect.left) / rect.width - size / 2, 0, 1 - size));
    const y = round3(clamp((e.clientY - rect.top) / rect.height - size / 2, 0, 1 - size));
    this.addBox(x, y);
  }

  onBoxDown(e: PointerEvent, idx: number): void {
    e.stopPropagation();
    this.selectedIdx.set(idx);
    if (e.button !== 0) return;
    const box = this.editing()?.words[idx]?.box;
    if (!box) return;
    this.startDrag('move', idx, { ...box }, e);
  }

  onHandleDown(e: PointerEvent, idx: number): void {
    e.stopPropagation();
    this.selectedIdx.set(idx);
    if (e.button !== 0) return;
    const box = this.editing()?.words[idx]?.box;
    if (!box) return;
    this.startDrag('resize', idx, { ...box }, e);
  }

  /** + button: duplicate the box without starting a drag. */
  onDuplicateDown(e: PointerEvent, idx: number): void {
    e.stopPropagation();
    e.preventDefault();
    this.duplicateBox(idx);
  }

  /** × button: delete the box without starting a drag. */
  onDeleteDown(e: PointerEvent, idx: number): void {
    e.stopPropagation();
    e.preventDefault();
    this.deleteBox(idx);
  }

  private startDrag(
    type: DragState['type'],
    idx: number,
    startBox: Box,
    e: PointerEvent,
  ): void {
    const rect = this.overlayEl().nativeElement.getBoundingClientRect();
    this.dragRef = {
      type,
      idx,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox,
      rect,
    };
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  // ---- save & export ----

  private serializeLevel(lv: Level): Level {
    return {
      id: lv.id,
      title: lv.title.trim() || lv.title,
      image: { src: lv.image.src, credit: lv.image.credit ?? '' },
      words: lv.words
        .filter((w) => w.word.trim().length > 0)
        .map((w) => ({ word: w.word.trim(), box: w.box })),
    };
  }

  private download(filename: string, data: unknown): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  exportLevel(): void {
    const lv = this.editing();
    if (!lv) return;
    this.download(`${lv.id}.json`, this.serializeLevel(lv));
    this.message.set('JSON exportiert ✓');
  }

  exportAll(): void {
    const all = this.db.customLevels();
    if (all.length === 0) {
      this.listMessage.set('Noch keine eigenen Level zum Exportieren.');
      return;
    }
    this.download('custom-levels.json', { levels: all.map((l) => this.serializeLevel(l)) });
    this.listMessage.set('Alle eigenen Level exportiert ✓');
  }

  async save(): Promise<void> {
    const lv = this.editing();
    if (!lv) return;
    const title = lv.title.trim();
    if (!title) {
      this.message.set('Bitte einen Titel eintragen.');
      return;
    }
    if (!lv.image.src) {
      this.message.set('Bitte ein Bild wählen.');
      return;
    }
    const words = lv.words.filter((w) => w.word.trim().length > 0);
    if (words.length === 0) {
      this.message.set('Bitte mindestens ein Wort anlegen.');
      return;
    }
    const clean: Level = {
      id: lv.id,
      title,
      image: { src: lv.image.src, credit: lv.image.credit ?? '' },
      words: words.map((w) => ({ word: w.word.trim(), box: w.box })),
    };
    await this.db.saveCustomLevel(clean);
    this.editing.set(clean);
    this.message.set('Gespeichert ✓');
    await this.reload();
  }
}
