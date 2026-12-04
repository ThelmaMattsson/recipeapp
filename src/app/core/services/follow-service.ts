import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class FollowService {
  private readonly supabase = inject(SupabaseService).client;

  // Follow a user
  async followUser(userId: string): Promise<void> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    const currentUser = userData.user;

    if (!currentUser) {
      throw new Error('You must be logged in to follow users.');
    }

    if (currentUser.id === userId) {
      throw new Error('You cannot follow yourself.');
    }

    const { error } = await this.supabase.from('user_follows').insert({
      follower_id: currentUser.id,
      following_id: userId,
    });

    if (error) throw error;
  }

  // Unfollow a user
  async unfollowUser(userId: string): Promise<void> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    const currentUser = userData.user;

    if (!currentUser) {
      throw new Error('You must be logged in to unfollow users.');
    }

    const { error } = await this.supabase
      .from('user_follows')
      .delete()
      .eq('follower_id', currentUser.id)
      .eq('following_id', userId);

    if (error) throw error;
  }

  // Remove a follower from your own followers
  async removeFollower(followerId: string): Promise<void> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    const currentUser = userData.user;

    if (!currentUser) {
      throw new Error('You must be logged in to remove followers.');
    }

    const { error } = await this.supabase
      .from('user_follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', currentUser.id);

    if (error) throw error;
  }

  // Check if the current user follows another user
  async isFollowing(userId: string): Promise<boolean> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    const currentUser = userData.user;

    if (!currentUser) return false;

    const { data, error } = await this.supabase
      .from('user_follows')
      .select('follower_id')
      .eq('follower_id', currentUser.id)
      .eq('following_id', userId)
      .maybeSingle();

    if (error) throw error;

    return !!data;
  }

  // Get follower count
  async getFollowerCount(userId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', userId);

    if (error) throw error;

    return count ?? 0;
  }

  // Get following count
  async getFollowingCount(userId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', userId);

    if (error) throw error;

    return count ?? 0;
  }

  // Get users who follow a specific user
  async getFollowers(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('user_follows')
      .select('follower_id')
      .eq('following_id', userId);

    if (error) throw error;

    return (data ?? []).map((row) => row.follower_id);
  }

  // Get users followed by a specific user
  async getFollowing(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('user_follows')
      .select('following_id')
      .eq('follower_id', userId);

    if (error) throw error;

    return (data ?? []).map((row) => row.following_id);
  }
}
