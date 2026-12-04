import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProfileService } from '../../../core/services/profile';
import { RecipeService } from '../../../core/services/recipe';
import { Collection, CollectionService } from '../../../core/services/collection';
import { Profile } from '../../../core/models/profile.model';
import { Recipe } from '../../../core/models/recipe.model';
import { FollowService } from '../../../core/services/follow-service';
import { AuthService } from '../../../core/services/auth';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { Breadcrumb } from '../../../shared/components/breadcrumb/breadcrumb';
import { RecipeGrid } from '../../../shared/components/recipe-grid/recipe-grid';
import { NotificationService } from '../../../core/services/notification';

type FollowProfile = Pick<Profile, 'id' | 'username'> & Partial<Pick<Profile, 'display_name'>>;

@Component({
  selector: 'app-public-profile',
  imports: [RouterLink, Spinner, Breadcrumb, RecipeGrid],
  templateUrl: './public-profile.html',
  styleUrl: './public-profile.scss',
})
export class PublicProfile implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly profileService = inject(ProfileService);
  private readonly recipeService = inject(RecipeService);
  private readonly collectionService = inject(CollectionService);
  private readonly followService = inject(FollowService);
  readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);

  profile = signal<Profile | null>(null);
  recipes = signal<Recipe[]>([]);
  collections = signal<Collection[]>([]);
  recipeCounts = signal<Record<string, number>>({});

  isLoading = signal(true);
  activeTab = signal<'recipes' | 'collections'>('recipes');

  followerCount = signal(0);
  followingCount = signal(0);
  isFollowing = signal(false);
  isFollowLoading = signal(false);

  async ngOnInit(): Promise<void> {
    const userId = this.route.snapshot.paramMap.get('id');

    if (!userId) {
      this.notificationService.showError('Could not find user.');
      this.isLoading.set(false);
      return;
    }

    try {
      const profile = await this.profileService.getProfileById(userId);

      if (!profile) {
        this.notificationService.showError('User not found.');
        return;
      }

      this.profile.set(profile);
      await this.loadFollowData(userId);

      const recipes = await this.loadPublicRecipes(userId);
      this.recipes.set(recipes);

      const collections = await this.collectionService.getPublicCollectionsByUser(userId);
      this.collections.set(collections);
    } catch (error) {
      console.error('Could not load public profile: ', error);
      this.notificationService.showError('Could not load profile. Try again');
    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadPublicRecipes(userId: string): Promise<Recipe[]> {
    return new Promise((resolve, reject) => {
      this.recipeService.getRecipes().subscribe({
        next: (recipes) => {
          resolve(recipes.filter((recipe) => recipe.userId === userId));
        },
        error: (error) => reject(error),
      });
    });
  }

  private async loadFollowData(userId: string): Promise<void> {
    const [followers, following] = await Promise.all([
      this.followService.getFollowerCount(userId),
      this.followService.getFollowingCount(userId),
    ]);

    this.followerCount.set(followers);
    this.followingCount.set(following);

    const currentUser = this.authService.user();

    if (currentUser && currentUser.id !== userId) {
      const isFollowing = await this.followService.isFollowing(userId);
      this.isFollowing.set(isFollowing);
    }
  }

  async toggleFollow(): Promise<void> {
    const profile = this.profile();

    if (!profile || this.isFollowLoading()) return;

    const currentUser = this.authService.user();

    if (!currentUser || currentUser.id === profile.id) return;

    this.isFollowLoading.set(true);

    try {
      if (this.isFollowing()) {
        await this.followService.unfollowUser(profile.id);
        this.isFollowing.set(false);
        this.followerCount.update((count) => count - 1);
      } else {
        await this.followService.followUser(profile.id);
        this.isFollowing.set(true);
        this.followerCount.update((count) => count + 1);
      }
    } catch (error) {
      console.error('Could not update follow status:', error);
    } finally {
      this.isFollowLoading.set(false);
    }
  }
}
