import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular';
import { ToastService } from 'src/app/services/toast.service';
import {
  UserDataService,
  WatchlistEntry,
} from 'src/app/services/user-data.service';

@Component({
  selector: 'app-watchlist',
  templateUrl: './watchlist.page.html',
  styleUrls: ['./watchlist.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class WatchlistPage {
  activeTab: 'all' | 'movie' | 'tv' = 'all';
  searchTerm = '';
  readonly tabs: { value: 'all' | 'movie' | 'tv'; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'movie', label: 'Movies' },
    { value: 'tv', label: 'TV' },
  ];

  constructor(
    public userData: UserDataService,
    private actionSheetCtrl: ActionSheetController,
    private router: Router,
    private toast: ToastService,
    private cdr: ChangeDetectorRef,
  ) {}

  get watchlist(): WatchlistEntry[] {
    return this.userData.getWatchlist();
  }

  get counts(): Record<'all' | 'movie' | 'tv', number> {
    const list = this.watchlist;
    return {
      all: list.length,
      movie: list.filter((i) => i.media_type === 'movie').length,
      tv: list.filter((i) => i.media_type === 'tv').length,
    };
  }

  get isFiltered(): boolean {
    return this.activeTab !== 'all' || this.searchTerm.trim() !== '';
  }

  setTab(tab: 'all' | 'movie' | 'tv') {
    this.activeTab = tab;
  }

  clearFilters() {
    this.activeTab = 'all';
    this.searchTerm = '';
  }

  get filteredWatchlist(): WatchlistEntry[] {
    const base =
      this.activeTab === 'all'
        ? this.watchlist
        : this.watchlist.filter((item) => item.media_type === this.activeTab);

    const q = this.searchTerm.trim().toLowerCase();
    if (!q) {
      return base;
    }
    return base.filter((item) => item.title.toLowerCase().includes(q));
  }

  poster(item: WatchlistEntry): string {
    return item.poster_path
      ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
      : 'assets/no-image.png';
  }

  addedOn(item: WatchlistEntry): string {
    return new Date(item.addedAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  remove(item: WatchlistEntry) {
    this.userData.removeFromWatchlist(item.media_type, item.id);
    void this.toast.showActionToast(
      `Removed “${item.title}” from Watchlist`,
      'Undo',
      () => {
        this.userData.addToWatchlist(item);
        this.cdr.markForCheck();
      },
      5000,
      'success',
    );
  }

  async openEntryActions(event: Event, item: WatchlistEntry) {
    event.preventDefault();
    event.stopPropagation();

    const actionSheet = await this.actionSheetCtrl.create({
      header: item.title,
      buttons: [
        {
          text: 'Open details',
          icon: 'open-outline',
          handler: () => {
            this.router.navigate(
              item.media_type === 'tv' ? ['/tv', item.id] : ['/movie', item.id],
            );
          },
        },
        {
          text: 'Remove from watchlist',
          role: 'destructive',
          icon: 'trash-outline',
          handler: () => this.remove(item),
        },
        {
          text: 'Cancel',
          role: 'cancel',
        },
      ],
    });

    await actionSheet.present();
  }
}
