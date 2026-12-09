import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProfileService } from '../../../core/services/profile';
import { FollowService } from '../../../core/services/follow-service';
import { AuthService } from '../../../core/services/auth';
import { Profile } from '../../../core/models/profile.model';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { Breadcrumb } from '../../../shared/components/breadcrumb/breadcrumb';
import { NotificationService } from '../../../core/services/notification';

@Component({
  selector: 'app-followers',
  imports: [RouterLink, Spinner, Breadcrumb],
  templateUrl: './followers.html',
  styleUrl: './followers.scss',
})
export class Followers implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly profileService = inject(ProfileService);
  private readonly followService = inject(FollowService);
  readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);

  profile = signal<Profile | null>(null);
  users = signal<Pick<Profile, 'id' | 'username' | 'display_name'>[]>([]);
  type = signal<'followers' | 'following'>('followers');

  isLoading = signal(true);
  isRemoving = signal(false);

  async ngOnInit(): Promise<void> {
    this.route.paramMap.subscribe((params) => {
      const userId = params.get('id');
      const type = params.get('type');

      if (!userId || (type !== 'followers' && type !== 'following')) {
        this.notificationService.showError('Could not find this page.');
        this.isLoading.set(false);
        return;
      }

      this.type.set(type);
      this.loadUsers(userId, type);
    });
  }

  private async loadUsers(userId: string, type: 'followers' | 'following'): Promise<void> {
    this.isLoading.set(true);
    this.users.set([]);

    try {
      const profile = await this.profileService.getProfileById(userId);

      if (!profile) {
        this.notificationService.showError('User not found.');
        return;
      }

      this.profile.set(profile);

      const userIds =
        type === 'followers'
          ? await this.followService.getFollowers(userId)
          : await this.followService.getFollowing(userId);

      if (userIds.length > 0) {
        const profiles = await this.profileService.getProfilesByIds(userIds);
        this.users.set(profiles);
      }
    } catch (error) {
      console.error('Could not load followers:', error);
      this.notificationService.showError('Could not load users. Try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  canRemoveFollowers(): boolean {
    return this.authService.user()?.id === this.profile()?.id;
  }

  async removeFollower(followerId: string): Promise<void> {
    if (!this.canRemoveFollowers() || this.isRemoving()) {
      return;
    }

    this.isRemoving.set(true);

    try {
      await this.followService.removeFollower(followerId);

      this.users.update((users) => users.filter((user) => user.id !== followerId));
    } catch (error) {
      console.error('COuld not remove follower: ', error);
    } finally {
      this.isRemoving.set(false);
    }
  }
}
