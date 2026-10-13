import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

/**
 * Header reutilizable para páginas del panel.
 *
 * Uso:
 * ```html
 * <app-page-header
 *   title="Usuarios"
 *   subtitle="Gestión de usuarios del sistema"
 *   buttonLabel="Nuevo Usuario"
 *   buttonIcon="person_add"
 *   (buttonClick)="openForm()"
 * />
 * ```
 */
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-header">
      <div class="page-header__text">
        <h1 class="page-header__title">{{ title }}</h1>
        <p class="page-header__subtitle" *ngIf="subtitle">{{ subtitle }}</p>
      </div>

      <div class="page-header__actions">
        <!-- Botón secundario opcional -->
        <button
          *ngIf="secondaryLabel"
          class="btn btn--secondary"
          (click)="secondaryClick.emit()"
        >
          <span *ngIf="secondaryIcon" class="material-icons">{{ secondaryIcon }}</span>
          {{ secondaryLabel }}
        </button>

        <!-- Botón principal -->
        <button
          *ngIf="buttonLabel"
          class="btn btn--primary"
          (click)="buttonClick.emit()"
        >
          <span *ngIf="buttonIcon" class="material-icons">{{ buttonIcon }}</span>
          {{ buttonLabel }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 28px;
      gap: 16px;
      flex-wrap: wrap;
    }

    .page-header__title {
      font-size: 1.6rem;
      font-weight: 700;
      margin: 0 0 4px 0;
      color: var(--text-primary, #1e293b);
    }

    .page-header__subtitle {
      font-size: 0.9rem;
      color: var(--text-secondary, #64748b);
      margin: 0;
    }

    .page-header__actions {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-shrink: 0;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 18px;
      border-radius: 8px;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.18s ease;
    }

    .btn--primary {
      background: var(--primary, #6366f1);
      color: #fff;
    }

    .btn--primary:hover {
      background: var(--primary-dark, #4f46e5);
      transform: translateY(-1px);
    }

    .btn--secondary {
      background: transparent;
      border: 1.5px solid var(--border, #e2e8f0);
      color: var(--text-secondary, #475569);
    }

    .btn--secondary:hover {
      background: var(--surface-hover, #f1f5f9);
    }

    .material-icons {
      font-size: 18px;
    }
  `]
})
export class PageHeaderComponent {
  @Input() title = '';
  @Input() subtitle?: string;

  @Input() buttonLabel?: string;
  @Input() buttonIcon?: string;
  @Output() buttonClick = new EventEmitter<void>();

  @Input() secondaryLabel?: string;
  @Input() secondaryIcon?: string;
  @Output() secondaryClick = new EventEmitter<void>();
}
