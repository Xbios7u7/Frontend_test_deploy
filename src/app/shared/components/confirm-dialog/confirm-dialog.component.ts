import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  color?: 'primary' | 'warn';
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule],
  template: `
    <div class="confirm-dialog">
      <div class="confirm-dialog__header">
        <mat-icon [class]="'confirm-dialog__icon confirm-dialog__icon--' + (data.color || 'warn')">
          {{ data.color === 'primary' ? 'help_outline' : 'warning_amber' }}
        </mat-icon>
        <h2 class="confirm-dialog__title">{{ data.title }}</h2>
      </div>
      <p class="confirm-dialog__message">{{ data.message }}</p>
      <div class="confirm-dialog__actions">
        <button mat-stroked-button (click)="dialogRef.close(false)">
          {{ data.cancelText || 'Cancelar' }}
        </button>
        <button
          mat-flat-button
          [color]="data.color || 'warn'"
          (click)="dialogRef.close(true)"
        >
          {{ data.confirmText || 'Confirmar' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .confirm-dialog {
      padding: 24px;
      min-width: 360px;
    }

    .confirm-dialog__header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
    }

    .confirm-dialog__icon {
      font-size: 28px;
      width: 28px;
      height: 28px;

      &--warn { color: var(--accent-danger); }
      &--primary { color: var(--accent-primary); }
    }

    .confirm-dialog__title {
      font-size: 1.15rem;
      font-weight: 600;
    }

    .confirm-dialog__message {
      color: var(--text-secondary);
      font-size: 0.9rem;
      line-height: 1.5;
      margin-bottom: 24px;
    }

    .confirm-dialog__actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
    }
  `],
})
export class ConfirmDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent>);
  readonly data: ConfirmDialogData = inject(MAT_DIALOG_DATA);
}
