import { Component, signal, inject } from '@angular/core';
import { RecipeCard } from '../../shared/components/recipe-card/recipe-card';
import { RecipeService } from '../../core/services/recipe';
import { Recipe } from '../../core/models/recipe.model';
import { ProfileService } from '../../core/services/profile';
import { Profile } from '../../core/models/profile.model';
import { FollowService } from '../../core/services/follow-service';
import { SupabaseService } from '../../core/services/supabase.service';
import { NotificationService } from '../../core/services/notification';

@Component({
  selector: 'app-home',
  imports: [RecipeCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  recipes = signal<Recipe[]>([]);
  profiles = signal<Partial<Record<string, Pick<Profile, 'id' | 'username'>>>>({});
  errorMessage = signal('');

  private readonly notificationService = inject(NotificationService);

  constructor(
    private recipeService: RecipeService,
    private profileService: ProfileService,
    private followService: FollowService,
    private supabaseService: SupabaseService,
  ) {
    void this.loadFeed();
  }

  async loadFeed(): Promise<void> {
    try {
      const { data: userData, error: userError } = await this.supabaseService.client.auth.getUser();

      if (userError) throw userError;

      const currentUser = userData.user;

      if (!currentUser) {
        this.recipes.set([]);
        return;
      }

      const followingIds = await this.followService.getFollowing(currentUser.id);

      const allowedUserIds = new Set([currentUser.is_anonymous, ...followingIds]);

      this.recipeService.getRecipes().subscribe({
        next: (recipes) => {
          const filteredRecipes = recipes.filter(
            (recipe) => recipe.userId !== null && allowedUserIds.has(recipe.userId),
          );

          this.recipes.set(filteredRecipes);

          const ownerIds = [
            ...new Set(
              filteredRecipes
                .map((recipe) => recipe.userId)
                .filter((userId): userId is string => userId !== null),
            ),
          ];

          this.profileService
            .getProfilesByIds(ownerIds)
            .then((profiles) => {
              this.profiles.set(
                Object.fromEntries(profiles.map((profile) => [profile.id, profile])),
              );
            })
            .catch((error: unknown) => {
              console.error('Could not load recipe owner profiles:', error);
              this.notificationService.showError('Could not load recipe owner usernames.');
            });
        },
        error: (error: unknown) => {
          console.error('Could not load recipes: ', error);
          this.notificationService.showError('Could not load recipes.');
        },
      });
    } catch (error: unknown) {
      console.error('COuld not load homefeed: ', error);
      this.notificationService.showError('Could not load your home feed.');
    }
  }
}
