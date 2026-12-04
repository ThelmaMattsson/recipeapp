import { Routes } from '@angular/router';
import { Auth } from './features/auth/auth';
import { Home } from './features/home/home';
import { RecipeList } from './shared/components/recipe-list/recipe-list';
import { RecipeDetail } from './features/recipes/recipe-detail/recipe-detail';
import { RecipeForm } from './features/recipes/recipe-form/recipe-form';
import { Collections } from './features/collections/collections';
import { Profile } from './features/profile/profile';
import { SearchPage } from './features/search-page/search-page';
import { CollectionDetail } from './features/collections/collection-detail/collection-detail';
import { PublicProfile } from './features/profile/public-profile/public-profile';
import { Followers } from './features/profile/followers/followers';

export const routes: Routes = [
  {
    path: '',
    component: Home,
  },
  {
    path: 'recipes',
    component: RecipeList,
  },
  {
    path: 'recipes/new',
    component: RecipeForm,
  },
  {
    path: 'recipes/:id',
    component: RecipeDetail,
  },
  {
    path: 'recipes/:id/edit',
    component: RecipeForm,
  },
  {
    path: 'search',
    component: SearchPage,
  },
  {
    path: 'collections',
    component: Collections,
  },
  {
    path: 'collections/:id',
    component: CollectionDetail,
  },
  {
    path: 'profile',
    component: Profile,
  },
  {
    path: 'profile/:id',
    component: PublicProfile,
  },
  {
    path: 'profile/:id/:type',
    component: Followers,
  },
  {
    path: 'auth',
    component: Auth,
  },
];
