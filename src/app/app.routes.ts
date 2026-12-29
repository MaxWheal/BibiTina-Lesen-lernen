import { Routes } from '@angular/router';
import { HomePage } from './pages/home';
import { SettingsPage } from './pages/settings';
import { FindGame } from './pages/find-game';
import { CropGame } from './pages/crop-game';
import { LetterGame } from './pages/letter-game';
import { EditorPage } from './pages/editor';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'einstellungen', component: SettingsPage },
  { path: 'editor', component: EditorPage },
  { path: 'buchstaben', component: LetterGame },
  { path: 'level/:id/wortsuche', component: FindGame },
  { path: 'level/:id/bildausschnitt', component: CropGame },
  { path: '**', redirectTo: '' },
];
