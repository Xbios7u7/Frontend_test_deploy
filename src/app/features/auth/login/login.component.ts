import { Component, inject, OnInit, AfterViewInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/auth';
import { environment } from '../../../../environments/environment';

declare const google: any;

interface TestAccount {
  name: string;
  email: string;
  role: string;
  badge: string;
  icon: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule, MatIconModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export default class LoginComponent implements OnInit, AfterViewInit {
  private readonly authService = inject(AuthService);
  readonly error = signal<string | null>(null);
  readonly isLoading = signal(false);
  readonly currentYear = new Date().getFullYear();
  readonly isDevMode = !environment.production;
  customEmail = '';

  readonly isGoogleConfigured =
    Boolean(environment.googleClientId) &&
    environment.googleClientId !== 'YOUR_GOOGLE_CLIENT_ID' &&
    !environment.googleClientId.includes('YOUR_GOOGLE');

  readonly testAccounts: TestAccount[] = [
    {
      name: 'Renato Campos',
      email: 'renatocamposguzman026@gmail.com',
      role: 'Superadmin',
      badge: 'superadmin',
      icon: 'admin_panel_settings',
    },
    {
      name: 'Renato Duoc',
      email: 'ren.campos@duocuc.cl',
      role: 'Admin de Área',
      badge: 'admin',
      icon: 'business',
    },
    {
      name: 'Exorde Infernal',
      email: 'xxx.exorde.infernal@gmail.com',
      role: 'Operador',
      badge: 'operator',
      icon: 'engineering',
    },
    {
      name: 'Carlos Mendoza',
      email: 'test.operador@sgar.local',
      role: 'Operador',
      badge: 'operator',
      icon: 'handyman',
    },
    {
      name: 'Beatriz Salazar',
      email: 'test.auditor@sgar.local',
      role: 'Auditor',
      badge: 'auditor',
      icon: 'fact_check',
    },
    {
      name: 'Matías Silva',
      email: 'test.usuario@sgar.local',
      role: 'Usuario',
      badge: 'user',
      icon: 'person',
    },
  ];

  loginDev(email: string): void {
    if (!email || !email.trim()) return;
    this.isLoading.set(true);
    this.error.set(null);
    this.authService.loginWithGoogle(`dev-token:${email.trim()}`).subscribe({
      next: () => {
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.error.set(err.error?.message || 'Error al iniciar sesión en modo desarrollo.');
      },
    });
  }

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    if (this.isGoogleConfigured) {
      this.setupGoogleButton();
    }
  }

  private setupGoogleButton(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Si la librería de Google ya existe en memoria (ej. tras logout)
    if (typeof google !== 'undefined' && google.accounts?.id) {
      this.renderGoogleButton();
      return;
    }

    // Si el script ya existe en el DOM y está terminando de cargar
    const existingScript = document.getElementById('google-gsi-script');
    if (existingScript) {
      existingScript.addEventListener('load', () => this.renderGoogleButton());
      return;
    }

    // Si es la primera carga, insertar el script
    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => this.renderGoogleButton();
    document.head.appendChild(script);
  }

  private renderGoogleButton(attempts = 0): void {
    if (typeof google === 'undefined' || !google.accounts?.id) return;

    const btnContainer = document.getElementById('google-signin-btn');
    if (!btnContainer) {
      // Reintentar si el contenedor en la plantilla aún no está listo
      if (attempts < 10) {
        setTimeout(() => this.renderGoogleButton(attempts + 1), 50);
      }
      return;
    }

    // Limpiar contenido previo para evitar botones duplicados
    btnContainer.innerHTML = '';

    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: { credential: string }) => this.handleCredentialResponse(response),
      auto_select: false,
      cancel_on_tap_outside: true,
    });

    google.accounts.id.renderButton(
      btnContainer,
      {
        theme: 'filled_black',
        size: 'large',
        width: 300,
        shape: 'pill',
        text: 'signin_with',
        locale: 'es',
      }
    );
  }

  private handleCredentialResponse(response: { credential: string }): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.authService.loginWithGoogle(response.credential).subscribe({
      next: () => {
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.error.set(err.error?.message || 'Error al iniciar sesión. Intenta de nuevo.');
      },
    });
  }
}
