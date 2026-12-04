import { Injectable, inject } from '@angular/core';
import { Profile } from '../models/profile.model';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly supabase = inject(SupabaseService).client;

  async getMyProfile(): Promise<Profile | null> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();
    if (userError) {
      throw userError;
    }

    if (!userData.user) {
      return null;
    }

    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data as Profile | null;
  }

  async getProfilesByIds(
    ids: string[],
  ): Promise<Pick<Profile, 'id' | 'username' | 'display_name'>[]> {
    if (ids.length === 0) {
      return [];
    }

    const { data, error } = await this.supabase
      .from('profiles')
      .select('id, username, display_name')
      .in('id', ids);

    if (error) {
      throw error;
    }

    return data ?? [];
  }

  async updateMyProfile(
    updates: Pick<Profile, 'username' | 'display_name' | 'bio' | 'avatar_url'>,
  ): Promise<void> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) {
      throw userError;
    }

    if (!userData.user) {
      throw new Error('You need to be logged in to edit profile.');
    }

    const { error } = await this.supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userData.user.id);

    if (error) {
      throw error;
    }
  }

  async searchPublicProfiles(searchTerm: string): Promise<Profile[]> {
    const term = searchTerm.trim();

    let query = this.supabase.from('profiles').select('*');

    if (term) {
      query = query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
    }

    const { data, error } = await query.order('display_name', { ascending: true });

    if (error) throw error;

    return data as Profile[];
  }

  async getProfileById(id: string): Promise<Profile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;

    return data as Profile | null;
  }
}
