import { Injectable, signal } from '@angular/core';

export interface Notification {
  id: number;
  type: 'success' | 'error';
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  notification = signal<Notification | null>(null);

  private timeoutId: ReturnType<typeof setTimeout> | undefined;
  private nextId = 0;

  showSuccess(message: string): void {
    this.show(message, 'success');
  }

  showError(message: string): void {
    this.show(message, 'error');
  }

  private show(message: string, type: 'success' | 'error'): void {
    if (this.timeoutId !== undefined) {
      clearTimeout(this.timeoutId);
    }

    const id = ++this.nextId;

    this.notification.set({ id, type, message });

    this.timeoutId = setTimeout(() => {
      if (this.notification()?.id === id) {
        this.notification.set(null);
      }
    }, 3000);
  }

  clear(): void {
    if (this.timeoutId !== undefined) {
      clearTimeout(this.timeoutId);
      this.timeoutId = undefined;
    }

    this.notification.set(null);
  }
}
