import { ImplicitReceiver } from '@angular/compiler';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecipeService } from '../../../core/services/recipe';
import { SavedRecipesService } from '../../../core/services/saved-recipes';
import { Recipe } from '../../../core/models/recipe.model';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { RecipeGrid } from '../../../shared/components/recipe-grid/recipe-grid';

@Component({
  selector: 'app-saved-recipes',
  imports: [RouterLink, Spinner, RecipeGrid],
  templateUrl: './saved-recipes.html',
  styleUrl: './saved-recipes.scss',
})
export class SavedRecipes implements OnInit {
  private readonly recipeService = inject(RecipeService);
  private readonly savedRecipesService = inject(SavedRecipesService);

  savedRecipes = signal<Recipe[]>([]);
  isLoading = signal(true);
  errorMessage = signal('');

  // async ngOnInit(): Promise<void> {
  //   try {
  //     const savedIds = await this.savedRecipesService.getSavedRecipeIds();

  //     this.recipeService.getRecipes().subscribe({
  //       next: (recipes) => {
  //         this.savedRecipes.set(recipes.filter((recipe) => savedIds.includes(recipe.id)));
  //         this.isLoading.set(false);
  //       },
  //       error: (error) => {
  //         console.error(error);
  //         this.errorMessage.set('Could not load saved recipes.');
  //         this.isLoading.set(false);
  //       },
  //     });
  //   } catch (error) {
  //     console.error(error);
  //     this.errorMessage.set('Could not load saved recipes.');
  //     this.isLoading.set(false);
  //   }
  // }

  async ngOnInit(): Promise<void> {
    try {
      const savedIds = await this.savedRecipesService.getSavedRecipeIds();

      console.log('Sparade recept-ID:n:', savedIds);

      this.recipeService.getRecipes().subscribe({
        next: (recipes) => {
          console.log(
            'Alla recept:',
            recipes.map((recipe) => ({
              id: recipe.id,
              title: recipe.title,
            })),
          );

          const filteredRecipes = recipes.filter((recipe) => savedIds.includes(recipe.id));

          console.log('Matchade sparade recept:', filteredRecipes);

          this.savedRecipes.set(filteredRecipes);
          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Could not load recipes:', error);
          this.errorMessage.set('Could not load saved recipes.');
          this.isLoading.set(false);
        },
      });
    } catch (error) {
      console.error('Could not load saved recipe IDs:', error);
      this.errorMessage.set('Could not load saved recipes.');
      this.isLoading.set(false);
    }
  }
}
