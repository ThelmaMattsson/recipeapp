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

  errorMessage = signal('');
  successMessage = signal('');
  showAddRecipes = signal(false);

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.errorMessage.set('Collection not found.');
      this.isLoading.set(false);
      return;
    }

    try {
      const collection = await this.collectionsService.getCollectionById(id);

      this.collection.set(collection);

      await this.loadCollectionRecipes(id);
    } catch (error: unknown) {
      console.error('Could not load collection: ', error);
      this.errorMessage.set('Could not load collection. Try again.');
    } finally {
      this.isLoading.set(false);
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
          this.errorMessage.set('Could not load collection recipes.');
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
    this.errorMessage.set('');

    try {
      const user = await this.authService.getUser();

      if (!user) {
        this.errorMessage.set('You must be logged in.');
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
          this.errorMessage.set('Could not load available recipes.');
          this.isLoadingRecipes.set(false);
        },
      });
    } catch (error: unknown) {
      console.error('Could not prepare recipes: ', error);
      this.errorMessage.set('Could not load recipes. Try again.');
      this.isLoadingRecipes.set(false);
    }
  }

  closeAddRecipes(): void {
    this.showAddRecipes.set(false);
    this.errorMessage.set('');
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
    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      await this.collectionsService.addRecipeToCollection(collectionId, recipeId);
      const recipe = this.availableRecipes().find((item) => item.id === recipeId);

      if (recipe) {
        this.recipes.update((recipes) => [...recipes, recipe]);
      }

      this.successMessage.set('Recipe added to collection.');
    } catch (error: unknown) {
      console.error('COuld not add recipe: ', error);
      this.errorMessage.set('Could not add recipe. Try again.');
    } finally {
      this.isAddingRecipe.set(false);
    }
  }

  async removeRecipe(recipeId: string): Promise<void> {
    const collectionId = this.collection()?.id;

    if (!collectionId) {
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      await this.collectionsService.removeRecipeFromCollection(collectionId, recipeId);

      this.recipes.update((recipes) => recipes.filter((recipe) => recipe.id !== recipeId));

      this.successMessage.set('Recipe removed from collection.');
    } catch (error: unknown) {
      console.error('Could not remove recipe: ', error);
      this.errorMessage.set('Could not remove recipe. Try again.');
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

    this.errorMessage.set('');
    this.successMessage.set('');
    this.showAddRecipes.set(false);
    this.isEditing.set(true);
  }

  cancelEditing(): void {
    this.isEditing.set(false);
    this.errorMessage.set('');
  }

  async saveCollection(): Promise<void> {
    const collection = this.collection();

    if (!collection) {
      return;
    }

    if (!this.editName.trim()) {
      this.errorMessage.set('Collection name is required.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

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
      this.successMessage.set('Collection updated.');
    } catch (error: unknown) {
      console.error('Could not update collection: ', error);
      this.errorMessage.set('Could not update collection. Try again.');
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
    this.errorMessage.set('');

    try {
      await this.collectionsService.deleteCollection(collection.id);

      await this.router.navigate(['/collections']);
    } catch (error: unknown) {
      console.error('Could not delete collection: ', error);
      this.errorMessage.set('Could not delete collection. Try again.');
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
