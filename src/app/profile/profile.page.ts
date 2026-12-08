import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
} from '@angular/core';
import { UserDataService, UserStats } from '../services/user-data.service';

const TOP_GENRES = 8;

interface LibraryCard {
  title: string;
  count: number;
  link: string[];
  icon: string;
  posters: string[];
  placeholders: number[];
}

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
  libraryCards: LibraryCard[] = [];
  /** Titles-count change vs the previous calendar year; null when no prior-year data or "All time". */
  titlesDelta: number | null = null;
  prevYear = '';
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

  deltaLabel(): string {
    if (this.titlesDelta === null) return '–';
    const d = this.titlesDelta;
    const sign = d > 0 ? '+' : d < 0 ? '−' : '±';
    return `${sign}${Math.abs(d)} vs ${this.prevYear}`;
  }

  getGenreColor(index: number): string {
    return this.genreColorPalette[index % this.genreColorPalette.length];
  }

  private refresh(): void {
    const watched = this.userData.getWatchedList();
    const watchlist = this.userData.getWatchlist();
    this.watchedCount = new Set(watched.map((e) => `${e.media_type}:${e.id}`)).size;
    this.watchlistCount = watchlist.length;
    this.libraryCards = [
      this.card('Watched', this.watchedCount, ['/profile/watched'], 'eye-outline', this.posters(watched)),
      this.card('Watchlist', this.watchlistCount, ['/profile/watchlist'], 'bookmark-outline', this.posters(watchlist)),
    ];

    let stats = this.userData.getStats(this.selectedStatsYear);
    if (this.selectedStatsYear !== 'all' && !stats.availableYears.includes(this.selectedStatsYear)) {
      this.selectedStatsYear = 'all';
      stats = this.userData.getStats('all');
    }
    this.stats = stats;
    this.titlesDelta = null;
    this.prevYear = '';
    if (this.selectedStatsYear !== 'all') {
      const prev = String(Number(this.selectedStatsYear) - 1);
      this.prevYear = prev;
      if (stats.availableYears.includes(prev)) {
        this.titlesDelta = stats.totalWatched - this.userData.getStats(prev).totalWatched;
      }
    }
    this.topGenres = (stats.topGenres || []).slice(0, TOP_GENRES);
    this.maxGenreCount = Math.max(1, ...this.topGenres.map((g) => g.count));
  }

  private card(title: string, count: number, link: string[], icon: string, posters: string[]): LibraryCard {
    return { title, count, link, icon, posters, placeholders: Array(4 - posters.length).fill(0) };
  }

  private posters(list: { poster_path?: string | null }[]): string[] {
    return list
      .filter((e) => e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }
}
