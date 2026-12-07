import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth';
import { Router } from '@angular/router';
import { NotificationService } from '../../core/services/notification';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class Auth {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  private readonly notificationService = inject(NotificationService);

  isRegisterMode = signal(false);
  email = signal('');
  password = signal('');
  isLoading = signal(false);

  async submit(): Promise<void> {
    this.isLoading.set(true);

    try {
      if (this.isRegisterMode()) {
        const data = await this.authService.signUp(this.email(), this.password());

        if (!data.session) {
          this.notificationService.showSuccess(
            'Kontot är skapat! Kontrollera din e-post för att bekräfta kontot.',
          );
        } else {
          this.notificationService.showSuccess('Du är registrerad och inloggad!');
        }
      } else {
        await this.authService.signIn(this.email(), this.password());

        await this.router.navigate(['/']);
      }
    } catch (error: unknown) {
      this.notificationService.showError(
        error instanceof Error ? error.message : 'Något gick fel. Försök igen.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  toggleMode(): void {
    this.isRegisterMode.update((value) => !value);
  }
}
