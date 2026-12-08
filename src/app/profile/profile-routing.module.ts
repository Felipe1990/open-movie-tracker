import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { ProfilePage } from './profile.page';

const routes: Routes = [
  {
    path: '',
    component: ProfilePage,
  },
  {
    path: 'watched',
    loadChildren: () =>
      import('./watched/watched.module').then((m) => m.WatchedPageModule),
  },
  {
    path: 'watchlist',
    loadChildren: () =>
      import('./watchlist/watchlist.module').then((m) => m.WatchlistPageModule),
  },
  // Old library pages, merged into Watched.
  { path: 'diary', redirectTo: '/profile/watched', pathMatch: 'full' },
  { path: 'liked', redirectTo: '/profile/watched?filter=like', pathMatch: 'full' },
  { path: 'ratings', redirectTo: '/profile/watched?sort=grade', pathMatch: 'full' },
  { path: 'reviews', redirectTo: '/profile/watched?filter=reviewed', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProfilePageRoutingModule {}
