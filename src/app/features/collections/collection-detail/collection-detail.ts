import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { Collection, CollectionService } from '../../../core/services/collection';
import { RecipeService } from '../../../core/services/recipe';
import { Recipe } from '../../../core/models/recipe.model';
import { AuthService } from '../../../core/services/auth';
import { SavedRecipesService } from '../../../core/services/saved-recipes';
import { FormsModule } from '@angular/forms';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { DropdownMenu } from '../../../shared/components/dropdown-menu/dropdown-menu';
import { Breadcrumb } from '../../../shared/components/breadcrumb/breadcrumb';
import { RecipeGrid } from '../../../shared/components/recipe-grid/recipe-grid';
import { NotificationService } from '../../../core/services/notification';
import { ProfileService } from '../../../core/services/profile';
import { Profile as UserProfile } from '../../../core/models/profile.model';
@Component({
  selector: 'app-collection-detail',
  imports: [RouterLink, FormsModule, Spinner, RecipeGrid, DropdownMenu, Breadcrumb],
  templateUrl: './collection-detail.html',
  styleUrl: './collection-detail.scss',
})
export class CollectionDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly collectionsService = inject(CollectionService);
  private readonly recipeService = inject(RecipeService);
  private readonly authService = inject(AuthService);
  private readonly savedRecipesService = inject(SavedRecipesService);
  private readonly router = inject(Router);
  private readonly notificationService = inject(NotificationService);
  private readonly profileService = inject(ProfileService);
  readonly creatorProfile = signal<UserProfile | null>(null);

  collection = signal<Collection | null>(null);
  recipes = signal<Recipe[]>([]);
  availableRecipes = signal<Recipe[]>([]);
  activeTab = signal<'my' | 'saved'>('my');
  myRecipes = signal<Recipe[]>([]);
  savedRecipes = signal<Recipe[]>([]);
  collectionRecipeIds = computed(() => this.recipes().map((recipe) => recipe.id));

  isLoading = signal(true);
  isLoadingRecipes = signal(false);
  isAddingRecipe = signal(false);

  isEditing = signal(false);
  isSaving = signal(false);
  isDeleting = signal(false);

  editName = '';
  editDescription = '';
  editIsPublic = false;

  showAddRecipes = signal(false);

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.notificationService.showError('Collection not found.');
      this.isLoading.set(false);
      return;
    }

    try {
      const collection = await this.collectionsService.getCollectionById(id);

      this.collection.set(collection);

      if (collection?.user_id) {
        await Promise.all([
          this.loadCreatorProfile(collection.user_id),
          this.loadCollectionRecipes(id),
        ]);
      } else {
        await this.loadCollectionRecipes(id);
      }
    } catch (error: unknown) {
      console.error('Could not load collection: ', error);
      this.notificationService.showError('Could not load collection. Try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadCreatorProfile(userId: string): Promise<void> {
    try {
      const profile = await this.profileService.getProfileById(userId);
      this.creatorProfile.set(profile);
    } catch (error: unknown) {
      console.error('Could not load collection creator profile:', error);
      this.notificationService.showError('Could not load collection creator profile.');
    }
  }

  async loadCollectionRecipes(collectionId: string): Promise<void> {
    const recipeIds = await this.collectionsService.getCollectionRecipeIds(collectionId);

    if (recipeIds.length === 0) {
      this.recipes.set([]);
      return;
    }

    return new Promise<void>((resolve) => {
      this.recipeService.getRecipes().subscribe({
        next: (recipes) => {
          this.recipes.set(recipes.filter((recipe) => recipeIds.includes(recipe.id)));
          resolve();
        },
        error: (error: unknown) => {
          console.error('Could not load collection recipes: ', error);
          this.notificationService.showError('Could not load collection recipes.');
          resolve();
        },
      });
    });
  }

  async openAddRecipes(): Promise<void> {
    this.isEditing.set(false);
    this.showAddRecipes.set(true);
    this.activeTab.set('my');
    this.isLoadingRecipes.set(true);

    try {
      const user = await this.authService.getUser();

      if (!user) {
        this.notificationService.showError('You must be logged in.');
        return;
      }

      const savedIds = await this.savedRecipesService.getSavedRecipeIds();

      this.recipeService.getRecipes().subscribe({
        next: (recipes) => {
          const ownRecipes = recipes.filter((recipe) => recipe.userId === user.id);

          const savedRecipes = recipes.filter((recipe) => savedIds.includes(recipe.id));

          this.myRecipes.set(ownRecipes);
          this.savedRecipes.set(savedRecipes);

          this.availableRecipes.set(ownRecipes);

          this.isLoadingRecipes.set(false);
        },
        error: (error: unknown) => {
          console.error('Could not load available recipes: ', error);
          this.notificationService.showError('Could not load available recipes.');
          this.isLoadingRecipes.set(false);
        },
      });
    } catch (error: unknown) {
      console.error('Could not prepare recipes: ', error);
      this.notificationService.showError('Could not load recipes. Try again.');
      this.isLoadingRecipes.set(false);
    }
  }

  closeAddRecipes(): void {
    this.showAddRecipes.set(false);
  }

  canEdit = computed(() => {
    const collection = this.collection();
    const user = this.authService.user();

    return !!collection && !!user && collection.user_id === user.id;
  });

  isRecipeInCollection(recipeId: string): boolean {
    return this.recipes().some((recipe) => recipe.id === recipeId);
  }

  async addRecipe(recipeId: string): Promise<void> {
    const collectionId = this.collection()?.id;

    if (!collectionId || this.isAddingRecipe()) {
      return;
    }

    if (this.isRecipeInCollection(recipeId)) {
      return;
    }

    this.isAddingRecipe.set(true);

    try {
      await this.collectionsService.addRecipeToCollection(collectionId, recipeId);
      const recipe = this.availableRecipes().find((item) => item.id === recipeId);

      if (recipe) {
        this.recipes.update((recipes) => [...recipes, recipe]);
      }

      this.notificationService.showSuccess('Recipe added to collection.');
    } catch (error: unknown) {
      console.error('COuld not add recipe: ', error);
      this.notificationService.showError('Could not add recipe. Try again.');
    } finally {
      this.isAddingRecipe.set(false);
    }
  }

  async removeRecipe(recipeId: string): Promise<void> {
    const collectionId = this.collection()?.id;

    if (!collectionId) {
      return;
    }

    try {
      await this.collectionsService.removeRecipeFromCollection(collectionId, recipeId);

      this.recipes.update((recipes) => recipes.filter((recipe) => recipe.id !== recipeId));

      this.notificationService.showSuccess('Recipe removed from collection.');
    } catch (error: unknown) {
      console.error('Could not remove recipe: ', error);
      this.notificationService.showError('Could not remove recipe. Try again.');
    }
  }

  startEditing(): void {
    const collection = this.collection();

    if (!collection) {
      return;
    }

    this.editName = collection.name;
    this.editDescription = collection.description ?? '';
    this.editIsPublic = collection.is_public;

    this.showAddRecipes.set(false);
    this.isEditing.set(true);
  }

  cancelEditing(): void {
    this.isEditing.set(false);
  }

  async saveCollection(): Promise<void> {
    const collection = this.collection();

    if (!collection) {
      return;
    }

    if (!this.editName.trim()) {
      this.notificationService.showError('Collection name is required.');
      return;
    }

    this.isSaving.set(true);

    try {
      await this.collectionsService.updateCollection(
        collection.id,
        this.editName,
        this.editDescription,
        this.editIsPublic,
      );

      this.collection.set({
        ...collection,
        name: this.editName.trim(),
        description: this.editDescription.trim() || null,
        is_public: this.editIsPublic,
        updated_at: new Date().toISOString(),
      });

      this.isEditing.set(false);
      this.notificationService.showSuccess('Collection updated.');
    } catch (error: unknown) {
      console.error('Could not update collection: ', error);
      this.notificationService.showError('Could not update collection. Try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async deleteCollection(): Promise<void> {
    const collection = this.collection();

    if (!collection || this.isDeleting()) {
      return;
    }

    const confirmed = confirm(
      'Are you sure you want to delete this colleciton? You can´t undo this action.',
    );

    if (!confirmed) {
      return;
    }

    this.isDeleting.set(true);

    try {
      await this.collectionsService.deleteCollection(collection.id);

      await this.router.navigate(['/collections']);
    } catch (error: unknown) {
      console.error('Could not delete collection: ', error);
      this.notificationService.showError('Could not delete collection. Try again.');
    } finally {
      this.isDeleting.set(false);
    }
  }

  setActiveTab(tab: 'my' | 'saved'): void {
    this.activeTab.set(tab);

    if (tab === 'my') {
      this.availableRecipes.set(this.myRecipes());
    } else {
      this.availableRecipes.set(this.savedRecipes());
    }
  }
}
