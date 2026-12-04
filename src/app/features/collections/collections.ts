import { Component, inject, OnInit, signal } from '@angular/core';
import { Collection, CollectionService } from '../../core/services/collection';
import { RouterLink } from '@angular/router';
import { NgModel, FormsModule } from '@angular/forms';
import { Spinner } from '../../shared/components/spinner/spinner';
import { DropdownMenu } from '../../shared/components/dropdown-menu/dropdown-menu';
import { NotificationService } from '../../core/services/notification';
@Component({
  selector: 'app-collections',
  imports: [RouterLink, FormsModule, Spinner, DropdownMenu],
  templateUrl: './collections.html',
  styleUrl: './collections.scss',
})
export class Collections implements OnInit {
  private readonly collectionsService = inject(CollectionService);
  private readonly notificationService = inject(NotificationService);

  collections = signal<Collection[]>([]);
  isLoading = signal(true);
  isCreating = signal(false);

  recipeCounts = signal<Record<string, number>>({});

  newName = '';
  newDescription = '';
  newIsPublic = false;

  async ngOnInit(): Promise<void> {
    await this.loadCollections();
  }

  async loadCollections(): Promise<void> {
    this.isLoading.set(true);

    try {
      const collections = await this.collectionsService.getMyCollections();

      this.collections.set(collections);

      const counts = await Promise.all(
        collections.map(async (collection) => ({
          id: collection.id,
          count: await this.collectionsService.getRecipeCount(collection.id),
        })),
      );

      this.recipeCounts.set(Object.fromEntries(counts.map((item) => [item.id, item.count])));
    } catch (error: unknown) {
      console.error('COuld not load collections: ', error);
      this.notificationService.showError('Could not load your collections. Try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  startCreating(): void {
    this.newName = '';
    this.newDescription = '';
    this.newIsPublic = false;
    this.isCreating.set(true);
  }

  cancelCreating(): void {
    this.isCreating.set(false);
  }

  async createCollection(): Promise<void> {
    if (!this.newName.trim()) {
      this.notificationService.showError('Collection name is required');
      return;
    }

    try {
      await this.collectionsService.createCollection(
        this.newName,
        this.newDescription,
        this.newIsPublic,
      );

      this.isCreating.set(false);
      this.notificationService.showSuccess('Collection created');

      await this.loadCollections();
    } catch (error: unknown) {
      console.error('Could not create collection: ', error);
      this.notificationService.showError('Could not create collection. Try again.');
    }
  }
}
