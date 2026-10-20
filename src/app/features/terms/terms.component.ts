import { Component, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-terms',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatCardModule, MatDividerModule],
  templateUrl: './terms.component.html',
  styleUrl: './terms.component.css',
})
export default class TermsComponent {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);

  readonly lastUpdated = '12 de Octubre de 2026';
  readonly version = '2.1.0';

  goBack(): void {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    } else {
      this.router.navigate(['/login']);
    }
  }

  printTerms(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  scrollToSection(id: string, event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
