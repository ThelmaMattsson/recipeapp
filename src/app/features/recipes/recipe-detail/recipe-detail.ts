import { Component, OnInit, signal, computed, inject, Input } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { AuthService } from '../../../core/services/auth';
import { Recipe } from '../../../core/models/recipe.model';
import { RecipeService } from '../../../core/services/recipe';
import { SavedRecipesService } from '../../../core/services/saved-recipes';
import { Breadcrumb } from '../../../shared/components/breadcrumb/breadcrumb';
import { DropdownMenu } from '../../../shared/components/dropdown-menu/dropdown-menu';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { Profile as UserProfile } from '../../../core/models/profile.model';
import { ProfileService } from '../../../core/services/profile';
import { Location } from '@angular/common';
import { NotificationService } from '../../../core/services/notification';
@Component({
  selector: 'app-recipe-detail',
  standalone: true,
  imports: [RouterLink, Breadcrumb, DropdownMenu, Spinner],
  templateUrl: './recipe-detail.html',
  styleUrl: './recipe-detail.scss',
})
export class RecipeDetail implements OnInit {
  recipe = signal<Recipe | undefined>(undefined);
  recipeId = signal<string | null>(null);
  showIngredients = signal<boolean>(true);
  showInstructions = signal<boolean>(false);
  isDeleting = signal(false);
  private authService = inject(AuthService);
  private savedRecipesService = inject(SavedRecipesService);
  isSaved = signal(false);
  isSaving = signal(false);
  private profileService = inject(ProfileService);
  creatorProfile = signal<UserProfile | null>(null);
  private location = inject(Location);
  private readonly notificationService = inject(NotificationService);

  constructor(
    private route: ActivatedRoute,
    private recipeService: RecipeService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const recipeId = params.get('id');
          this.recipeId.set(recipeId);
          this.recipe.set(undefined);

          return recipeId ? this.recipeService.getRecipeById(recipeId) : of(undefined);
        }),
      )
      .subscribe({
        next: (recipe) => {
          this.recipe.set(recipe);
          void this.checkIfSaved(recipe?.id);

          if (recipe?.userId) {
            void this.loadCreatorProfile(recipe.userId);
          } else {
            this.creatorProfile.set(null);
          }
        },
        error: (error) => {
          console.error('Could not get recipe:', error);
        },
      });
  }

  async loadCreatorProfile(userId: string): Promise<void> {
    try {
      const profile = await this.profileService.getProfileById(userId);
      this.creatorProfile.set(profile);
    } catch (error) {
      console.error('Could not load creator profile:', error);
      this.creatorProfile.set(null);
    }
  }

  instructionsClicked(event: MouseEvent): void {
    this.showInstructions.set(true);
    this.showIngredients.set(false);
  }

  ingredientsClicked(event: MouseEvent): void {
    this.showInstructions.set(false);
    this.showIngredients.set(true);
  }

  canManageRecipe = computed(() => {
    const recipe = this.recipe();
    const user = this.authService.user();

    return !!user && !!recipe && recipe.userId === user.id;
  });

  async deleteRecipe(id: string): Promise<void> {
    const confirmed = confirm(
      'Are you sure you want to delete this recipe? You can´t undo this action.',
    );

    if (!confirmed) {
      return;
    }

    this.isDeleting.set(true);

    try {
      await this.recipeService.deleteRecipe(id);

      this.notificationService.showSuccess('Recipe deleted!');
      if (window.history.length > 1) {
        this.location.back();
      } else {
        await this.router.navigate(['/']);
      }
    } catch (error: unknown) {
      console.error('Could not delete recipe: ', error);

      this.notificationService.showError(
        error instanceof Error ? error.message : 'Could not delete recipe, try again.',
      );
    } finally {
      this.isDeleting.set(false);
    }
  }

  async checkIfSaved(recipeId: string | undefined): Promise<void> {
    this.isSaved.set(false);

    if (!recipeId || !this.authService.isLoggedIn()) {
      return;
    }

    try {
      const savedIds = await this.savedRecipesService.getSavedRecipeIds();
      this.isSaved.set(savedIds.includes(recipeId));
    } catch (error) {
      console.error('Could not check saved recipe: ', error);
    }
  }

  async toggleSaved(): Promise<void> {
    const recipeId = this.recipeId();

    if (!recipeId || this.isSaving()) {
      return;
    }

    if (!this.authService.isLoggedIn()) {
      this.notificationService.showError('You need to be logged in to save recipe.');
      return;
    }

    this.isSaving.set(true);
    this.notificationService.showError('');

    try {
      if (this.isSaved()) {
        await this.savedRecipesService.unsaveRecipe(recipeId);
        this.isSaved.set(false);
      } else {
        await this.savedRecipesService.saveRecipe(recipeId);
        this.isSaved.set(true);
      }
    } catch (error) {
      console.error('Could not change saved recipe: ', error);
      this.notificationService.showError('Could not save recipe. Try again.');
    } finally {
      this.isSaving.set(false);
    }
  }
}
