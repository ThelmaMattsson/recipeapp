import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Recipe } from '../../../core/models/recipe.model';

@Component({
  selector: 'app-recipe-grid',
  imports: [RouterLink],
  templateUrl: './recipe-grid.html',
  styleUrl: './recipe-grid.scss',
})
export class RecipeGrid {
  recipes = input<Recipe[]>([]);

  showActions = input(false);

  clickable = input(true);

  collectionRecipeIds = input<string[]>([]);

  addRecipe = output<string>();
  removeRecipe = output<string>();

  isRecipeInCollection(recipeId: string): boolean {
    return this.collectionRecipeIds().includes(recipeId);
  }
}
