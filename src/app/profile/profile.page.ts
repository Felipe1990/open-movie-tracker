import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
} from '@angular/core';
import {
  UserDataService,
  UserStats,
  WatchedEntry,
  WatchlistEntry,
} from '../services/user-data.service';
import { gradeOf } from '../services/grade';
import { CalendarDate } from '../services/calendar-date';
import { HapticFeedbackService } from '../services/haptic-feedback.service';
import { MetadataBackfillService } from '../services/metadata-backfill.service';
import {
  formatCountry,
  formatDurationDetail,
  formatDurationHero,
  formatLanguage,
} from '../services/analytics-format';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ProfilePage implements OnInit {
  activityPage = 0;
  readonly pageSize = 20;

  selectedStatsYear = 'all';
  statsTab: 'overview' | 'grades' | 'time' | 'people' | 'genres' = 'overview';

  private cachedStats: UserStats | null = null;
  private cachedYear: string | null = null;
  private cachedWatchedCount: number | null = null;

  readonly genreColorPalette = [
    '#06b6d4', // Cyan
    '#f97316', // Orange
    '#f59e0b', // Amber
    '#8b5cf6', // Purple
    '#ef4444', // Rose
    '#10b981', // Emerald
    '#6366f1', // Indigo
    '#ec4899', // Pink
    '#14b8a6', // Teal
    '#84cc16', // Lime
  ];

  constructor(
    public userData: UserDataService,
    private cdr: ChangeDetectorRef,
    private metadataBackfill: MetadataBackfillService,
    private haptics: HapticFeedbackService,
  ) {}

  ngOnInit(): void {
    this.refreshStatsCache();
  }

  ionViewWillEnter(): void {
    this.refreshStatsCache();
    this.cdr.markForCheck();
  }

  get backfillProgress$() {
    return this.metadataBackfill.getProgress();
  }

  get stats(): UserStats {
    const watched = this.watchedEntries;
    if (
      !this.cachedStats ||
      this.cachedYear !== this.selectedStatsYear ||
      this.cachedWatchedCount !== watched.length
    ) {
      this.cachedStats = this.userData.getStats(this.selectedStatsYear);
      this.cachedYear = this.selectedStatsYear;
      this.cachedWatchedCount = watched.length;
    }
    return this.cachedStats;
  }

  refreshStatsCache(): void {
    this.cachedStats = null;
    this.cachedYear = null;
    this.cachedWatchedCount = null;
  }

  setStatsYear(year: string): void {
    this.selectedStatsYear = year;
    this.refreshStatsCache();
    this.cdr.markForCheck();
  }

  async refreshStatsData(): Promise<void> {
    this.haptics.lightImpact();
    await this.metadataBackfill.refreshStats(true);
    this.refreshStatsCache();
    this.cdr.markForCheck();
  }

  // ── List Cards Posters & Data ───────────────────────────────────────────

  get watchedEntries(): WatchedEntry[] {
    return this.userData.getWatchedList();
  }

  get watchedPosters(): string[] {
    return this.watchedEntries
      .filter((e) => e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }

  get watchlistPosters(): string[] {
    return this.userData.getWatchlist()
      .filter((w) => w.poster_path)
      .slice(0, 4)
      .map((w) => `https://image.tmdb.org/t/p/w185${w.poster_path}`);
  }

  get likedPosters(): string[] {
    return this.watchedEntries
      .filter((e) => gradeOf(e) === 'like' && e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }

  get diaryPosters(): string[] {
    return this.watchedEntries
      .filter((e) => !e.dateUnknown && e.watchedAt && e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }

  get gradedPosters(): string[] {
    return this.watchedEntries
      .filter((e) => gradeOf(e) !== null && e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }

  get reviewsPosters(): string[] {
    return this.watchedEntries
      .filter((e) => !!e.review?.trim() && e.poster_path)
      .slice(0, 4)
      .map((e) => `https://image.tmdb.org/t/p/w185${e.poster_path}`);
  }

  // ── Stats Visualizations Data ──────────────────────────────────────────

  get currentYearWatchedCount(): number {
    const yr = String(new Date().getFullYear());
    return this.watchedEntries.filter(
      (e) => !e.dateUnknown && e.watchedAt && e.watchedAt.startsWith(yr)
    ).length;
  }

  get gradedCount(): number {
    if (this.selectedStatsYear && this.selectedStatsYear !== 'all') {
      const c = this.stats.gradeCounts;
      return c.like + c.meh + c.dislike;
    }
    return this.watchedEntries.filter((e) => gradeOf(e) !== null).length;
  }

  get reviewsCount(): number {
    return this.watchedEntries.filter((e) => !!e.review?.trim()).length;
  }

  get moviePercentage(): number {
    const total = this.stats.totalMovies + this.stats.totalTv;
    return total > 0 ? Math.round((this.stats.totalMovies / total) * 100) : 0;
  }

  get tvPercentage(): number {
    const total = this.stats.totalMovies + this.stats.totalTv;
    return total > 0 ? Math.round((this.stats.totalTv / total) * 100) : 0;
  }

  get maxDirectorCount(): number {
    const dirs = this.stats.topDirectors || [];
    return dirs.length ? Math.max(...dirs.map((d) => d.count), 1) : 1;
  }

  get maxCastCount(): number {
    const cast = this.stats.topCast || [];
    return cast.length ? Math.max(...cast.map((c) => c.count), 1) : 1;
  }

  get maxGenreCount(): number {
    const genres = this.stats.topGenres || [];
    return genres.length ? Math.max(...genres.map((g) => g.count), 1) : 1;
  }

  get maxDecadeCount(): number {
    const list = this.stats.decades || [];
    return list.length ? Math.max(...list.map((d) => d.count), 1) : 1;
  }

  get maxMonthCount(): number {
    const list = this.stats.watchedByMonth || [];
    return list.length ? Math.max(...list.map((m) => m.count), 1) : 1;
  }

  get maxLanguageCount(): number {
    const list = this.stats.languages || [];
    return list.length ? Math.max(...list.map((l) => l.count), 1) : 1;
  }

  get maxCountryCount(): number {
    const list = this.stats.productionCountries || [];
    return list.length ? Math.max(...list.map((c) => c.count), 1) : 1;
  }

  get maxWeekdayCount(): number {
    const list = this.stats.watchedByWeekday || [];
    return list.length ? Math.max(...list.map((w) => w.count), 1) : 1;
  }

  getPeakWeekday(): string {
    const list = this.stats.watchedByWeekday || [];
    if (!list.length) return '—';
    const sorted = [...list].sort((a, b) => b.count - a.count);
    return sorted[0].count > 0 ? sorted[0].day : '—';
  }

  get heatmapWeeks(): { weekIndex: number; days: { date: string; count: number; level: number }[] }[] {
    const days = this.stats.activityHeatmap || [];
    const weeks: { weekIndex: number; days: { date: string; count: number; level: number }[] }[] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push({
        weekIndex: Math.floor(i / 7),
        days: days.slice(i, i + 7),
      });
    }
    return weeks;
  }

  getGenreColor(index: number): string {
    return this.genreColorPalette[index % this.genreColorPalette.length];
  }

  monthLabel(iso: string): string {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const parts = iso.split('-');
    if (parts.length < 2) return iso;
    const m = parseInt(parts[1], 10);
    return months[m - 1] || iso;
  }

  get watchlistEntries(): WatchlistEntry[] {
    return this.userData.getWatchlist();
  }

  formatHeroDuration(hours: number): string {
    return formatDurationHero(hours);
  }

  formatDetailDuration(hours: number): string {
    return formatDurationDetail(hours);
  }

  getLanguageDisplayName(code: string): string {
    return formatLanguage(code);
  }

  getCountryDisplayName(code: string): string {
    return formatCountry(code);
  }

  get isDegenerateFormat(): boolean {
    return this.stats.totalMovies === 0 || this.stats.totalTv === 0;
  }
}
