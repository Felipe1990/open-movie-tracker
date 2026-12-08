import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
} from '@angular/core';
import { UserDataService, UserStats } from '../services/user-data.service';

const TOP_GENRES = 8;

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ProfilePage implements OnInit {
  selectedStatsYear = 'all';

  stats!: UserStats;
  watchedCount = 0;
  watchlistCount = 0;
  watchedPosters: string[] = [];
  watchlistPosters: string[] = [];
  topGenres: { name: string; count: number }[] = [];
  maxGenreCount = 1;

  readonly genreColorPalette = [
    '#06b6d4',
    '#f97316',
    '#f59e0b',
    '#8b5cf6',
    '#ef4444',
    '#10b981',
    '#6366f1',
    '#ec4899',
  ];

  constructor(
    private userData: UserDataService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.refresh();
  }

  ionViewWillEnter(): void {
    this.refresh();
    this.cdr.markForCheck();
  }

  setStatsYear(year: string): void {
    this.selectedStatsYear = year;
    this.refresh();
    this.cdr.markForCheck();
  }

  getGenreColor(index: number): string {
    return this.genreColorPalette[index % this.genreColorPalette.length];
  }

  private refresh(): void {
    const watched = this.userData.getWatchedList();
    const watchlist = this.userData.getWatchlist();
    this.watchedCount = new Set(watched.map((e) => `${e.media_type}:${e.id}`)).size;
    this.watchlistCount = watchlist.length;
    this.watchedPosters = this.posters(watched);
    this.watchlistPosters = this.posters(watchlist);

    let stats = this.userData.getStats(this.selectedStatsYear);
    if (this.selectedStatsYear !== 'all' && !stats.availableYears.includes(this.selectedStatsYear)) {
      this.selectedStatsYear = 'all';
      stats = this.userData.getStats('all');
    }
    this.stats = stats;
    this.topGenres = (stats.topGenres || []).slice(0, TOP_GENRES);
    this.maxGenreCount = Math.max(1, ...this.topGenres.map((g) => g.count));
  }

  private posters(list: { poster_path?: string | null }[]): string[] {
    return list
      .filter((e) => e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }
}
