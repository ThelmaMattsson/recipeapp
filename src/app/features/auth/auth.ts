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
  username = signal('');
  displayName = signal('');
  isLoading = signal(false);

  async submit(): Promise<void> {
    if (this.isRegisterMode() && (!this.username().trim() || !this.displayName().trim())) {
      this.notificationService.showError('Enter all fields.');
      return;
    }
    this.isLoading.set(true);

    try {
      if (this.isRegisterMode()) {
        const data = await this.authService.signUp(
          this.email(),
          this.password(),
          this.username(),
          this.displayName(),
        );

        if (!data.session) {
          this.notificationService.showSuccess('Account created! Check your email to verify.');
        } else {
          this.notificationService.showSuccess('You´re registered and logged in!');
        }
      } else {
        await this.authService.signIn(this.email(), this.password());

        await this.router.navigate(['/']);
      }
    } catch (error: unknown) {
      this.notificationService.showError(
        error instanceof Error ? error.message : 'Something went wrong. Try again.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  toggleMode(): void {
    this.isRegisterMode.update((value) => !value);
  }
}
