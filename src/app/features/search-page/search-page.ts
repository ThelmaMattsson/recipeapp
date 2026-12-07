import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RecipeService } from '../../core/services/recipe';
import { Recipe } from '../../core/models/recipe.model';
import { Collection, CollectionService } from '../../core/services/collection';
import { Profile } from '../../core/models/profile.model';
import { ProfileService } from '../../core/services/profile';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Spinner } from '../../shared/components/spinner/spinner';
import { RecipeGrid } from '../../shared/components/recipe-grid/recipe-grid';
import { NotificationService } from '../../core/services/notification';

@Component({
  selector: 'app-search-page',
  imports: [FormsModule, RouterLink, Spinner, RecipeGrid],
  templateUrl: './search-page.html',
  styleUrl: './search-page.scss',
})
export class SearchPage implements OnInit {
  private readonly recipeService = inject(RecipeService);
  private readonly collectionService = inject(CollectionService);
  private readonly profileService = inject(ProfileService);
  private readonly searchSubject = new Subject<string>();
  private readonly notificationService = inject(NotificationService);

  searchTerm = signal('');
  recipes = signal<Recipe[]>([]);
  collections = signal<Collection[]>([]);
  isLoading = signal(true);
  activeFilter = signal<'all' | 'recipes' | 'collections' | 'users'>('all');
  profiles = signal<Profile[]>([]);
  recipeCounts = signal<Record<string, number>>({});

  async ngOnInit(): Promise<void> {
    this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
      this.searchRecipes();
      this.loadCollectionsForSearch();
      this.loadProfilesForSearch();
    });
    await this.loadLatestRecipes();
  }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.searchSubject.next(value);
  }

  async loadLatestRecipes(): Promise<void> {
    this.isLoading.set(true);

    try {
      const recipes = await this.recipeService.getLatestPublicRecipes();
      this.recipes.set(recipes);
    } catch (error) {
      console.error('Could not load latest recipes: ', error);
      this.notificationService.showError('Could not load recipes. Try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  filteredRecipes(): Recipe[] {
    const term = this.searchTerm().trim().toLowerCase();

    if (!term) {
      return this.recipes();
    }

    return this.recipes().filter((recipe) => {
      const title = recipe.title.toLowerCase();
      const description = recipe.description.toLowerCase();

      const tags = recipe.tags.some((tag) => tag.toLowerCase().includes(term));

      return title.includes(term) || description.includes(term) || tags;
    });
  }

  setFilter(filter: 'all' | 'recipes' | 'collections' | 'users'): void {
    this.activeFilter.set(filter);
  }

  async loadCollections(): Promise<void> {
    try {
      const collections = await this.collectionService.searchPublicCollections('');

      this.collections.set(collections);

      const counts = await Promise.all(
        collections.map(async (collection) => ({
          id: collection.id,
          count: await this.collectionService.getRecipeCount(collection.id),
        })),
      );

      this.recipeCounts.set(Object.fromEntries(counts.map((item) => [item.id, item.count])));
    } catch (error: unknown) {
      console.error('Could not load public collections: ', error);
    }
  }

  filteredCollections(): Collection[] {
    const term = this.searchTerm().trim().toLowerCase();

    if (!term) {
      return this.collections();
    }

    return this.collections().filter((collection) => {
      const name = collection.name.toLowerCase();
      const description = collection.description?.toLowerCase() ?? '';

      return name.includes(term) || description.includes(term);
    });
  }

  async loadProfiles(): Promise<void> {
    try {
      const profiles = await this.profileService.searchPublicProfiles('');

      this.profiles.set(profiles);
    } catch (error) {
      console.error('Could not load public profiles: ', error);
    }
  }

  filteredProfiles(): Profile[] {
    const term = this.searchTerm().trim().toLowerCase();

    if (!term) {
      return this.profiles();
    }

    return this.profiles().filter((profile) => {
      const username = profile.username?.toLowerCase() ?? '';
      const displayName = profile.display_name?.toLowerCase() ?? '';

      return username.includes(term) || displayName.includes(term);
    });
  }

  async searchRecipes(): Promise<void> {
    const term = this.searchTerm().trim();

    if (!term) {
      await this.loadLatestRecipes();
      return;
    }

    try {
      const recipes = await this.recipeService.searchRecipes(term);
      this.recipes.set(recipes);
    } catch (error) {
      console.error('Could not search recipes: ', error);
      this.notificationService.showError('Could not search recipes. Try again.');
      this.recipes.set([]);
    }
  }

  async loadCollectionsForSearch(): Promise<void> {
    const term = this.searchTerm().trim();

    if (!term) {
      this.collections.set([]);
      return;
    }

    try {
      const collections = await this.collectionService.searchPublicCollections(term);

      this.collections.set(collections);
    } catch (error) {
      console.error('Could not search public collections: ', error);
      this.collections.set([]);
    }
  }

  async loadProfilesForSearch(): Promise<void> {
    const term = this.searchTerm().trim();

    if (!term) {
      this.profiles.set([]);
      return;
    }

    try {
      const profiles = await this.profileService.searchPublicProfiles(term);

      this.profiles.set(profiles);
    } catch (error) {
      console.error('Could not search public profiles: ', error);
      this.profiles.set([]);
    }
  }
}
