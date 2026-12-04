import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';

export interface Collection {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

@Injectable({
  providedIn: 'root',
})
export class CollectionService {
  private readonly supabase = inject(SupabaseService).client;

  async getMyCollections(): Promise<Collection[]> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
      return [];
    }
    const { data, error } = await this.supabase
      .from('collections')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data as Collection[];
  }

  async getPublicCollections(): Promise<Collection[]> {
    const { data, error } = await this.supabase
      .from('collections')
      .select('*')
      .eq('is_public', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data as Collection[];
  }

  async getCollectionById(id: string): Promise<Collection | null> {
    const { data, error } = await this.supabase
      .from('collections')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;

    return data as Collection | null;
  }

  async getCollectionRecipeIds(collectionId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('collection_recipes')
      .select('recipe_id')
      .eq('collection_id', collectionId)
      .order('position', { ascending: true });

    if (error) throw error;

    return data.map((row) => row.recipe_id);
  }

  async addRecipeToCollection(collectionId: string, recipeId: string): Promise<void> {
    const { error } = await this.supabase
      .from('collection_recipes')
      .insert({ collection_id: collectionId, recipe_id: recipeId });

    if (error) throw error;
  }

  async removeRecipeFromCollection(collectionId: string, recipeId: string): Promise<void> {
    const { error } = await this.supabase
      .from('collection_recipes')
      .delete()
      .eq('collection_id', collectionId)
      .eq('recipe_id', recipeId);

    if (error) throw error;
  }

  async createCollection(
    name: string,
    description: string,
    isPublic: boolean,
  ): Promise<Collection> {
    const { data: userData, error: userError } = await this.supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
      throw new Error('You need to be logged in yo create a collection');
    }

    const { data, error } = await this.supabase
      .from('collections')
      .insert({
        user_id: userData.user.id,
        name: name.trim(),
        description: description.trim() || null,
        is_public: isPublic,
      })
      .select()
      .single();

    if (error) throw error;

    return data as Collection;
  }

  async updateCollection(
    id: string,
    name: string,
    description: string,
    isPublic: boolean,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('collections')
      .update({
        name: name.trim(),
        description: description.trim() || null,
        is_public: isPublic,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) throw error;
  }

  async deleteCollection(id: string): Promise<void> {
    const { error } = await this.supabase.from('collections').delete().eq('id', id);
  }

  async searchPublicCollections(searchTerm: string): Promise<Collection[]> {
    const term = searchTerm.trim();

    let query = this.supabase.from('collections').select('*').eq('is_public', true);

    if (term) {
      query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    return data as Collection[];
  }

  async getPublicCollectionsByUser(userId: string): Promise<Collection[]> {
    const { data, error } = await this.supabase
      .from('collections')
      .select('*')
      .eq('user_id', userId)
      .eq('is_public', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data as Collection[];
  }

  async getRecipeCount(collectionId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('collection_recipes')
      .select('*', { count: 'exact', head: true })
      .eq('collection_id', collectionId);

    if (error) throw error;

    return count ?? 0;
  }
}
