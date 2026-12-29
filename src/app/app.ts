import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { DbService } from './db.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="app-shell">
      <header class="app-header">
        <a routerLink="/" class="brand" aria-label="Zur Startseite">
          <span class="brand-horse" aria-hidden="true">🐴</span>
          <span class="brand-text">Lesen lernen<br /><small>auf dem Reiterhof</small></span>
        </a>
        <a routerLink="/einstellungen" class="gear" aria-label="Einstellungen">⚙️</a>
      </header>
      <main><router-outlet /></main>
    </div>
  `,
  styles: `
    .app-shell {
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    .app-header {
      background: linear-gradient(90deg, var(--bibi-pink), var(--bibi-magenta));
      color: #fff;
      padding: 0.75rem 1rem;
      box-shadow: var(--shadow);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .gear {
      font-size: 1.7rem;
      text-decoration: none;
      line-height: 1;
      padding: 0.25rem;
      border-radius: 12px;
      transition: transform 0.1s;

      &:active { transform: scale(0.9) rotate(20deg); }
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      text-decoration: none;
      color: #fff;
    }
    .brand-horse { font-size: 2.2rem; }
    .brand-text {
      font-family: var(--font-fun);
      font-size: 1.4rem;
      line-height: 1.1;
      text-shadow: 0 2px 0 rgba(0, 0, 0, 0.15);
    }
    .brand-text small {
      font-size: 0.85rem;
      font-family: var(--font-body);
      font-weight: 600;
      opacity: 0.9;
    }
    main { flex: 1; }
  `,
})
export class App implements OnInit {
  private readonly db = inject(DbService);

  ngOnInit(): void {
    void this.db.init();
  }
}
