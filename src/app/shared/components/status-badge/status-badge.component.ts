import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Badge reutilizable para mostrar estado activo/inactivo.
 *
 * Uso:
 * ```html
 * <app-status-badge [isActive]="user.isActive" />
 * ```
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="status-badge" [class.status-badge--active]="isActive" [class.status-badge--inactive]="!isActive">
      <span class="status-badge__dot"></span>
      {{ isActive ? (activeLabel || 'Activo') : (inactiveLabel || 'Inactivo') }}
    </span>
  `,
  styles: [`
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 0.02em;
    }

    .status-badge__dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .status-badge--active {
      background: rgba(34, 197, 94, 0.12);
      color: #16a34a;
    }

    .status-badge--active .status-badge__dot {
      background: #22c55e;
    }

    .status-badge--inactive {
      background: rgba(239, 68, 68, 0.10);
      color: #dc2626;
    }

    .status-badge--inactive .status-badge__dot {
      background: #ef4444;
    }
  `]
})
export class StatusBadgeComponent {
  @Input() isActive = false;
  @Input() activeLabel?: string;
  @Input() inactiveLabel?: string;
}
