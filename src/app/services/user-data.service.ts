import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { ToastService } from './toast.service';
import { CalendarDate } from './calendar-date';
import { Grade, GRADES, gradeOf } from './grade';

export interface UserProfile {
  displayName: string;
  bio: string;
  avatarBase64: string | null;
  coverBase64: string | null;
  joinedAt: string;
}

export interface MediaMetadataSnapshot {
  runtimeMinutes?: number;
  genres?: Array<{ id: number; name: string }>;
  releaseYear?: number;
  releaseDate?: string;
  originalLanguage?: string;
  productionCountries?: string[];
  directors?: Array<{ id: number; name: string; profilePath?: string | null; gender?: number }>;
  topCast?: Array<{ id: number; name: string; profilePath?: string | null; gender?: number }>;
  tmdbVoteAverage?: number;
  tmdbVoteCount?: number;
  tmdbPopularity?: number;
  belongsToCollection?: { id: number; name: string; posterPath?: string | null } | null;
  productionCompanies?: Array<{ id: number; name: string; country?: string }>;
  posterPath?: string | null;
  backdropPath?: string | null;
  numberOfEpisodes?: number;
  numberOfSeasons?: number;
  episodeRuntimes?: number[];
}

export interface WatchedEntry {
  entryId: string; // Unique UUID per log event (supports rewatches/multiple logs for same title)
  id: number; // TMDb media ID
  media_type: 'movie' | 'tv';
  title: string;
  poster_path: string | null;
  watchedAt: string | null; // Calendar date YYYY-MM-DD, or null when watch date is unknown
  dateUnknown?: boolean; // true if film was logged without a specific date
  approximateDate?: boolean; // true if date was inferred or fallback
  importerCreated?: boolean; // true if entry was created by importer
  userEdited?: boolean; // true if user manually modified the entry
  rewatch: boolean;
  rating: number | null; // 0.5 to 5.0 in 0.5 steps
  review: string;
  tags: string[];
  liked: boolean;
  sourceKey?: string; // Stable external reference key (e.g. Letterboxd URI)
  release_date?: string;
  first_air_date?: string;
  snapshot?: MediaMetadataSnapshot;
}

export interface WatchlistEntry {
  id: number;
  media_type: 'movie' | 'tv';
  title: string;
  poster_path: string | null;
  addedAt: string;
  release_date?: string;
  first_air_date?: string;
  snapshot?: MediaMetadataSnapshot;
}

export interface FavoriteEntry {
  id: number;
  media_type: 'movie' | 'tv';
  title: string;
  poster_path: string | null;
  backdrop_path?: string | null;
}

export interface UserList {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  items: WatchlistEntry[];
}

export interface AppSettings {
  theme: 'system' | 'light' | 'dark';
  language: string;
  region: string;
  includeAdult: boolean;
  displayName: string;
  excludeLanguages: string[];
  fadeWatched: boolean;
  defaultMediaTab: 'movies' | 'tv';
  primaryColor: 'green' | 'red';
  tmdbApiKey?: string;
  autoCheckUpdates?: boolean;
  hapticsEnabled?: boolean;
  customCover?: {
    mediaType: 'movie' | 'tv';
    id: number;
    backdropPath: string;
    title?: string;
  } | null;
}

type SettingsRecord = AppSettings & {
  episodeWatched?: Record<string, boolean>;
};

interface LegacyUserRating {
  rating: number;
  date: string;
}

interface LegacyUserReview {
  text: string;
  rating?: number;
  spoilers: boolean;
  date: string;
}

export interface ImportResult {
  success: boolean;
  message: string;
  importedCounts?: {
    watched: number;
    watchlist: number;
    favorites: number;
    lists: number;
  };
  /** Number of invalid items that were skipped during import. */
  skippedCount?: number;
}

export interface MetricCoverage {
  covered: number;
  total: number;
  percent: number;
}

export interface MetricCoverageSummary {
  directors: MetricCoverage;
  cast: MetricCoverage;
  genres: MetricCoverage;
  languages: MetricCoverage;
  countries: MetricCoverage;
  runtimes: MetricCoverage;
  dates: MetricCoverage;
}

export interface CrowdDeltaItem {
  id: number;
  title: string;
  userRating: number;
  tmdbRating: number;
  delta: number;
}

export interface UserStats {
  totalWatched: number;
  totalMovies: number;
  totalTv: number;
  totalHoursEstimated: number;
  totalHoursKnown: number;
  knownRuntimeCount: number;
  knownRuntimePercentage: number;
  averageRating: number | null;
  ratingsDistribution: Record<string, number>;
  watchedByMonth: { month: string; count: number }[];
  topGenres: { name: string; count: number }[];
  likedCount: number;
  /** Titles per grade (latest entry per title); ungraded titles are not counted. */
  gradeCounts: Record<Grade, number>;
  /** Share of graded titles that are Like (0-100), null when nothing is graded. */
  likedPercent: number | null;
  rewatches: number;
  firstWatches: number;
  rewatchPercentage: number;
  decades: { decade: string; count: number }[];
  topDirectors: { id?: number; name: string; count: number; avgRating: number | null; profilePath?: string | null }[];
  topCast: { id?: number; name: string; count: number; avgRating: number | null; profilePath?: string | null; gender?: number }[];
  topActors: { id?: number; name: string; count: number; avgRating: number | null; profilePath?: string | null; gender?: number }[];
  topActresses: { id?: number; name: string; count: number; avgRating: number | null; profilePath?: string | null; gender?: number }[];
  availableYears: string[];
  undatedCount: number;
  enrichedCount: number;
  coveragePercentage: number;
  coverageNotice?: string;
  coverage: MetricCoverageSummary;

  // Letterboxd Pro Analytics
  activityHeatmap: { date: string; count: number; level: number; isToday?: boolean }[];
  currentStreak: number;
  longestStreak: number;
  watchedByWeekday: { day: string; count: number }[];
  runtimeDistribution: { range: string; count: number }[];
  productionCountries: { country: string; count: number }[];
  languages: { language: string; count: number }[];
  crowdDeltaAverage: number | null;
  contrarianScore: number | null;
  generosityScore: number | null;
  controversialPicks: CrowdDeltaItem[];
  highestAboveCrowd: CrowdDeltaItem[];
  highestBelowCrowd: CrowdDeltaItem[];
  genreAverages: { name: string; avgRating: number; count: number }[];
  decadeAverages: { decade: string; avgRating: number; count: number }[];
  tvAnalytics: {
    episodesWatched: number;
    completedSeasons: number;
    inProgressShows: number;
    totalTvHours: number;
  };
  watchlistHealth: {
    totalItems: number;
    completionRate: number;
    medianAgeDays: number;
    averageAgeDays: number;
    oldestAgeDays: number;
    runtimeToClearHours: number;
  };
}

export interface BackfillItemStatus {
  status: 'pending' | 'done' | 'failed';
  attempts: number;
  lastAttempt?: string;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class UserDataService {
  readonly SCHEMA_VERSION = 5;
  readonly SCHEMA_VERSION_KEY = 'mva_schema_version';
  readonly PROFILE_KEY = 'mva_profile';
  readonly WATCHED_KEY = 'mva_watched';
  readonly WATCHLIST_KEY = 'mva_watchlist';
  readonly FAVORITES_KEY = 'mva_favorites';
  readonly LISTS_KEY = 'mva_lists';
  readonly SETTINGS_KEY = 'mva_settings';
  readonly BOOKMARKED_LISTS_KEY = 'mva_bookmarked_lists';
  readonly RECENT_LISTS_KEY = 'mva_recent_lists';
  readonly LIST_SCROLL_KEY = 'mva_list_scroll';
  readonly BACKUP_KEY = 'mva_backup_before_import';
  readonly BACKFILL_STATUS_KEY = 'mva_backfill_status';
  readonly PERSON_PHOTOS_KEY = 'mva_person_photos';

  /** Letterboxd import keys (see letterboxd-import.service.ts and tmdb-matcher.ts). */
  private readonly LETTERBOXD_BACKUP_KEY = 'mva_import_backup';
  private readonly LETTERBOXD_SESSION_KEY = 'mva_import_session';
  private readonly LETTERBOXD_MATCH_CACHE_KEY = 'mva_import_match_cache';
  private readonly TMDB_CACHE_PREFIX = 'tmdb_cache_v';

  private inMemoryCache = new Map<string, any>();
  private readonly writeFailedSubject = new Subject<void>();

  /**
   * Emits every time a localStorage write finally fails (quota exceeded, even after
   * the TMDB response cache was purged and the write retried). The UI can subscribe
   * and show a "Couldn't save: storage is full" message. The in-memory cache is
   * invalidated for the failed key, so subsequent reads reflect what is really stored.
   */
  readonly lastWriteFailed$: Observable<void> = this.writeFailedSubject.asObservable();

  constructor(private toast: ToastService) {
    this.hookStorage();
    this.initializeStorage();
  }

  private hookStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    const origSet = localStorage.setItem.bind(localStorage);
    const origRemove = localStorage.removeItem.bind(localStorage);
    const origClear = localStorage.clear.bind(localStorage);

    localStorage.setItem = (k: string, v: string) => {
      origSet(k, v);
      this.inMemoryCache.delete(k);
    };
    localStorage.removeItem = (k: string) => {
      origRemove(k);
      this.inMemoryCache.delete(k);
    };
    localStorage.clear = () => {
      origClear();
      this.inMemoryCache.clear();
    };

    window.addEventListener('storage', (e) => {
      if (e.key) {
        this.inMemoryCache.delete(e.key);
      } else {
        this.inMemoryCache.clear();
      }
    });
  }

  public invalidateCache(key?: string): void {
    if (key) {
      this.inMemoryCache.delete(key);
    } else {
      this.inMemoryCache.clear();
    }
  }

  private initializeStorage(): void {
    // Each migration is isolated: bad stored data must never break app start-up,
    // and a migration that did not fully succeed does not advance the schema version.
    const steps: Array<{ run: () => void; version?: number }> = [
      { run: () => this.migrateFromLegacy() },
      { run: () => this.migrateToSchemaV2(), version: 2 },
      { run: () => this.migrateToSchemaV3(), version: 3 },
      { run: () => this.migrateToSchemaV4(), version: 4 },
      { run: () => this.migrateToSchemaV5(), version: 5 },
      { run: () => this.harvestCachedPersonPhotos() },
    ];
    for (const step of steps) {
      try {
        step.run();
      } catch {
        // ignore: the version marker stays where it was, the step retries next launch
      }
      // Never run a later schema step on data an earlier step failed to migrate.
      if (step.version !== undefined && Number(localStorage.getItem(this.SCHEMA_VERSION_KEY) || '1') < step.version) {
        break;
      }
    }
  }

  /** Advances the schema version marker; returns false when the write failed. */
  private setSchemaVersion(version: number): boolean {
    try {
      localStorage.setItem(this.SCHEMA_VERSION_KEY, String(version));
      return true;
    } catch {
      return false;
    }
  }

  private harvestCachedPersonPhotos(): void {
    const photos = this.readJson<Record<string, string>>(this.PERSON_PHOTOS_KEY, {});
    let modified = false;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.TMDB_CACHE_PREFIX)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            const data = parsed?.data || {};
            const cast = data.credits?.cast || data.aggregate_credits?.cast || [];
            const crew = data.credits?.crew || data.aggregate_credits?.crew || [];
            const allMembers = [...(Array.isArray(cast) ? cast : []), ...(Array.isArray(crew) ? crew : [])];
            if (Array.isArray(allMembers)) {
              for (const c of allMembers) {
                if (c && c.profile_path) {
                  if (c.id && !photos[String(c.id)]) {
                    photos[String(c.id)] = c.profile_path;
                    modified = true;
                  }
                  if (c.name && !photos[c.name]) {
                    photos[c.name] = c.profile_path;
                    modified = true;
                  }
                }
              }
            }
          }
        }
      }
    } catch {
      // ignore
    }
    if (modified) {
      this.writeJson(this.PERSON_PHOTOS_KEY, photos);
    }
  }

  getPersonPhoto(id: number | string): string | null {
    if (!id) return null;
    const photos = this.readJson<Record<string, string>>(this.PERSON_PHOTOS_KEY, {});
    return photos[String(id)] || null;
  }

  savePersonPhoto(id: number | string, path: string): void {
    if (!id || !path) return;
    const photos = this.readMutable<Record<string, string>>(this.PERSON_PHOTOS_KEY, {});
    photos[String(id)] = path;
    this.writeJson(this.PERSON_PHOTOS_KEY, photos);
  }

  // ── Profile ──────────────────────────────────────────────────────────────

  getProfile(): UserProfile {
    const stored = this.readJson<UserProfile | null>(this.PROFILE_KEY, null);
    if (!stored) {
      const fresh = this.buildDefaultProfile();
      this.writeJson(this.PROFILE_KEY, fresh);
      return fresh;
    }
    const joinedAt = stored.joinedAt || new Date().toISOString();
    const merged: UserProfile = {
      displayName: stored.displayName || 'Movie Fan',
      bio: stored.bio || '',
      avatarBase64: stored.avatarBase64 ?? null,
      coverBase64: stored.coverBase64 ?? null,
      joinedAt,
    };
    if (joinedAt !== stored.joinedAt) {
      this.writeJson(this.PROFILE_KEY, merged);
    }
    return merged;
  }

  saveProfile(patch: Partial<UserProfile>): void {
    const current = this.getProfile();
    const defined: Partial<UserProfile> = {};
    (Object.keys(patch) as Array<keyof UserProfile>).forEach((k) => {
      if (patch[k] !== undefined) {
        (defined as Record<string, unknown>)[k] = patch[k];
      }
    });
    const updated: UserProfile = {
      ...current,
      ...defined,
      joinedAt: current.joinedAt || defined.joinedAt || new Date().toISOString(),
    };
    this.writeJson(this.PROFILE_KEY, updated);
  }

  // ── Watched (Multi-Entry & Rewatch Support) ───────────────────────────────

  getWatched(): Record<string, WatchedEntry> {
    return this.readJson<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
  }

  getWatchedList(): WatchedEntry[] {
    const entries = Object.values(this.getWatched()).filter((e) => !!e && typeof e === 'object');
    return entries.sort((a, b) => {
      if (a.dateUnknown && !b.dateUnknown) return 1;
      if (!a.dateUnknown && b.dateUnknown) return -1;
      return (b.watchedAt || '').localeCompare(a.watchedAt || '');
    });
  }

  getWatchedCount(): number {
    return Object.keys(this.getWatched()).length;
  }

  getWatchedEntry(mediaType: string, id: number): WatchedEntry | null {
    const all = this.getAllWatchedEntriesFor(mediaType, id);
    return all.length ? all[0] : null;
  }

  getAllWatchedEntriesFor(mediaType: string, id: number): WatchedEntry[] {
    const watched = Object.values(this.getWatched());
    return watched
      .filter((e) => !!e && e.media_type === mediaType && e.id === id)
      .sort((a, b) => {
        if (a.dateUnknown && !b.dateUnknown) return 1;
        if (!a.dateUnknown && b.dateUnknown) return -1;
        return (b.watchedAt || '').localeCompare(a.watchedAt || '');
      });
  }

  logEntry(
    entry: {
      entryId?: string;
      id: number;
      media_type: 'movie' | 'tv';
      title: string;
      poster_path?: string | null;
      watchedAt?: string | null;
      dateUnknown?: boolean;
      approximateDate?: boolean;
      importerCreated?: boolean;
      userEdited?: boolean;
      rewatch?: boolean;
      rating?: number | null;
      review?: string;
      tags?: string[];
      liked?: boolean;
      sourceKey?: string;
      release_date?: string;
      first_air_date?: string;
      snapshot?: MediaMetadataSnapshot;
      isNewRewatchLog?: boolean;
    },
  ): WatchedEntry {
    const watched = this.readMutable<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
    const existingSameTitle = this.getWatchedEntry(entry.media_type, entry.id);

    // If explicit entryId is provided, update that entry.
    // If not provided and not explicitly a new rewatch log, update existing entry if present, else create new.
    let targetEntryId = entry.entryId;
    if (!targetEntryId) {
      if (existingSameTitle && !entry.isNewRewatchLog) {
        targetEntryId = existingSameTitle.entryId;
      } else {
        targetEntryId = crypto.randomUUID();
      }
    }

    const existingTarget = watched[targetEntryId] || existingSameTitle;

    const isExplicitlyUnknown = entry.dateUnknown === true || entry.watchedAt === null;
    let watchedAt: string | null = null;
    if (!isExplicitlyUnknown) {
      if (entry.watchedAt) {
        watchedAt = CalendarDate.toDateString(entry.watchedAt);
      } else if (existingTarget && existingTarget.watchedAt && !existingTarget.dateUnknown) {
        watchedAt = CalendarDate.toDateString(existingTarget.watchedAt);
      }
    }

    const isDateUnknown = isExplicitlyUnknown || watchedAt === null;
    const finalWatchedAt = isDateUnknown ? null : watchedAt;

    const rating = this.normalizeRating(
      entry.rating !== undefined ? entry.rating : (existingTarget?.rating ?? null),
    );

    const fullEntry: WatchedEntry = {
      entryId: targetEntryId,
      id: entry.id,
      media_type: entry.media_type,
      title: entry.title,
      poster_path: entry.poster_path !== undefined ? entry.poster_path : (existingTarget?.poster_path ?? null),
      watchedAt: finalWatchedAt,
      dateUnknown: isDateUnknown,
      approximateDate: isDateUnknown ? false : (entry.approximateDate ?? existingTarget?.approximateDate ?? false),
      importerCreated: entry.importerCreated ?? existingTarget?.importerCreated ?? false,
      userEdited: entry.userEdited !== undefined ? entry.userEdited : (existingTarget?.userEdited ?? false),
      rewatch: entry.rewatch ?? (existingSameTitle ? true : false),
      rating,
      review: entry.review ?? existingTarget?.review ?? '',
      tags: entry.tags ?? existingTarget?.tags ?? [],
      liked: entry.liked ?? existingTarget?.liked ?? false,
      sourceKey: entry.sourceKey ?? existingTarget?.sourceKey,
      release_date: entry.release_date ?? existingTarget?.release_date,
      first_air_date: entry.first_air_date ?? existingTarget?.first_air_date,
      snapshot: entry.snapshot ?? existingTarget?.snapshot,
    };

    watched[targetEntryId] = fullEntry;
    this.writeJson(this.WATCHED_KEY, watched);
    return fullEntry;
  }

  logEntries(
    entries: Array<{
      entryId?: string;
      id: number;
      media_type: 'movie' | 'tv';
      title: string;
      poster_path?: string | null;
      watchedAt?: string | null;
      dateUnknown?: boolean;
      approximateDate?: boolean;
      importerCreated?: boolean;
      userEdited?: boolean;
      rewatch?: boolean;
      rating?: number | null;
      review?: string;
      tags?: string[];
      liked?: boolean;
      sourceKey?: string;
      release_date?: string;
      first_air_date?: string;
      snapshot?: MediaMetadataSnapshot;
      isNewRewatchLog?: boolean;
    }>,
  ): WatchedEntry[] {
    const watched = this.readMutable<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
    const result: WatchedEntry[] = [];

    const existingById = new Map<string, WatchedEntry>();
    Object.values(watched).forEach((w) => {
      const key = `${w.media_type}:${w.id}`;
      if (!existingById.has(key)) {
        existingById.set(key, w);
      }
    });

    for (const entry of entries) {
      const sameTitleKey = `${entry.media_type}:${entry.id}`;
      const existingSameTitle = existingById.get(sameTitleKey);

      let targetEntryId = entry.entryId;
      if (!targetEntryId) {
        if (existingSameTitle && !entry.isNewRewatchLog) {
          targetEntryId = existingSameTitle.entryId;
        } else {
          targetEntryId = crypto.randomUUID();
        }
      }

      const existingTarget = watched[targetEntryId] || existingSameTitle;

      const isExplicitlyUnknown = entry.dateUnknown === true || entry.watchedAt === null;
      let watchedAt: string | null = null;
      if (!isExplicitlyUnknown) {
        if (entry.watchedAt) {
          watchedAt = CalendarDate.toDateString(entry.watchedAt);
        } else if (existingTarget && existingTarget.watchedAt && !existingTarget.dateUnknown) {
          watchedAt = CalendarDate.toDateString(existingTarget.watchedAt);
        }
      }

      const isDateUnknown = isExplicitlyUnknown || watchedAt === null;
      const finalWatchedAt = isDateUnknown ? null : watchedAt;

      const rating = this.normalizeRating(
        entry.rating !== undefined ? entry.rating : (existingTarget?.rating ?? null),
      );

      const fullEntry: WatchedEntry = {
        entryId: targetEntryId,
        id: entry.id,
        media_type: entry.media_type,
        title: entry.title,
        poster_path: entry.poster_path !== undefined ? entry.poster_path : (existingTarget?.poster_path ?? null),
        watchedAt: finalWatchedAt,
        dateUnknown: isDateUnknown,
        approximateDate: isDateUnknown ? false : (entry.approximateDate ?? existingTarget?.approximateDate ?? false),
        importerCreated: entry.importerCreated ?? existingTarget?.importerCreated ?? false,
        userEdited: entry.userEdited !== undefined ? entry.userEdited : (existingTarget?.userEdited ?? false),
        rewatch: entry.rewatch ?? (existingSameTitle ? true : false),
        rating,
        review: entry.review ?? existingTarget?.review ?? '',
        tags: entry.tags ?? existingTarget?.tags ?? [],
        liked: entry.liked ?? existingTarget?.liked ?? false,
        sourceKey: entry.sourceKey ?? existingTarget?.sourceKey,
        release_date: entry.release_date ?? existingTarget?.release_date,
        first_air_date: entry.first_air_date ?? existingTarget?.first_air_date,
        snapshot: entry.snapshot ?? existingTarget?.snapshot,
      };

      watched[targetEntryId] = fullEntry;
      if (!existingById.has(sameTitleKey)) {
        existingById.set(sameTitleKey, fullEntry);
      }
      result.push(fullEntry);
    }

    this.writeJson(this.WATCHED_KEY, watched);
    return result;
  }

  removeWatched(mediaType: string, id: number, entryId?: string): void {
    const watched = this.readMutable<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
    if (entryId && watched[entryId]) {
      delete watched[entryId];
      this.writeJson(this.WATCHED_KEY, watched);
      return;
    }

    let modified = false;
    Object.keys(watched).forEach((k) => {
      const e = watched[k];
      if (e && e.media_type === mediaType && e.id === id) {
        delete watched[k];
        modified = true;
      }
    });

    if (modified) {
      this.writeJson(this.WATCHED_KEY, watched);
    }
  }

  getBackfillStatus(): Record<string, BackfillItemStatus> {
    return this.readJson<Record<string, BackfillItemStatus>>(this.BACKFILL_STATUS_KEY, {});
  }

  setBackfillItemStatus(mediaType: string, id: number, status: BackfillItemStatus): void {
    const all = this.readMutable<Record<string, BackfillItemStatus>>(this.BACKFILL_STATUS_KEY, {});
    all[`${mediaType}:${id}`] = status;
    this.writeJson(this.BACKFILL_STATUS_KEY, all);
  }

  resetFailedBackfills(): void {
    const all = this.readMutable<Record<string, BackfillItemStatus>>(this.BACKFILL_STATUS_KEY, {});
    let modified = false;
    Object.keys(all).forEach((k) => {
      if (all[k]?.status === 'failed') {
        delete all[k];
        modified = true;
      }
    });
    if (modified) {
      this.writeJson(this.BACKFILL_STATUS_KEY, all);
    }
  }

  updateSnapshot(mediaType: string, id: number, snapshot: MediaMetadataSnapshot): void {
    const watched = this.readMutable<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
    let modified = false;
    Object.keys(watched).forEach((k) => {
      const e = watched[k];
      if (e && e.media_type === mediaType && e.id === id) {
        e.snapshot = snapshot;
        modified = true;
      }
    });
    if (modified) {
      this.writeJson(this.WATCHED_KEY, watched);
    }
    this.setBackfillItemStatus(mediaType, id, {
      status: 'done',
      attempts: 1,
      lastAttempt: new Date().toISOString(),
    });
  }

  getMissingSnapshotTitles(): Array<{ media_type: 'movie' | 'tv'; id: number; title: string }> {
    const watched = Object.values(this.getWatched());
    const seen = new Map<string, { media_type: 'movie' | 'tv'; id: number; title: string; watchedAt: string | null; rating: number | null }>();
    const backfillStatus = this.getBackfillStatus();

    watched.forEach((e) => {
      const key = `${e.media_type}:${e.id}`;
      const status = backfillStatus[key];
      // Skip if explicitly marked done or failed with max attempts >= 3
      if (status && (status.status === 'done' || (status.status === 'failed' && status.attempts >= 3))) {
        return;
      }
      const hasSnapshot = !!e.snapshot && (!!e.snapshot.directors || !!e.snapshot.genres || e.snapshot.runtimeMinutes !== undefined || !!e.snapshot.originalLanguage);
      if (!hasSnapshot) {
        const existing = seen.get(key);
        if (!existing) {
          seen.set(key, {
            media_type: e.media_type,
            id: e.id,
            title: e.title,
            watchedAt: e.watchedAt || null,
            rating: typeof e.rating === 'number' ? e.rating : null,
          });
        } else {
          if (e.watchedAt && (!existing.watchedAt || e.watchedAt > existing.watchedAt)) {
            existing.watchedAt = e.watchedAt;
          }
          if (typeof e.rating === 'number' && (existing.rating === null || e.rating > existing.rating)) {
            existing.rating = e.rating;
          }
        }
      }
    });

    const missing = Array.from(seen.values());
    missing.sort((a, b) => {
      if (a.watchedAt && b.watchedAt) {
        const cmp = b.watchedAt.localeCompare(a.watchedAt);
        if (cmp !== 0) return cmp;
      } else if (a.watchedAt && !b.watchedAt) {
        return -1;
      } else if (!a.watchedAt && b.watchedAt) {
        return 1;
      }
      const ratingA = a.rating ?? -1;
      const ratingB = b.rating ?? -1;
      return ratingB - ratingA;
    });

    return missing.map((m) => ({ media_type: m.media_type, id: m.id, title: m.title }));
  }

  isWatched(mediaType: string, id: number): boolean {
    return this.getAllWatchedEntriesFor(mediaType, id).length > 0;
  }

  isLiked(mediaType: string, id: number): boolean {
    return gradeOf(this.getWatchedEntry(mediaType, id)) === 'like';
  }

  // ── Watchlist ────────────────────────────────────────────────────────────

  getWatchlist(): WatchlistEntry[] {
    const record = this.readJson<Record<string, WatchlistEntry>>(
      this.WATCHLIST_KEY,
      {},
    );
    return Object.values(record)
      .filter((w) => !!w && typeof w === 'object')
      .sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || '')));
  }

  addToWatchlist(item: Omit<WatchlistEntry, 'addedAt'> & { addedAt?: string }): void {
    const record = this.readMutable<Record<string, WatchlistEntry>>(
      this.WATCHLIST_KEY,
      {},
    );
    const key = `${item.media_type}:${item.id}`;
    if (!record[key]) {
      record[key] = {
        ...item,
        addedAt: item.addedAt || new Date().toISOString(),
      };
      this.writeJson(this.WATCHLIST_KEY, record);
    }
  }

  removeFromWatchlist(mediaType: string, id: number): void {
    const record = this.readMutable<Record<string, WatchlistEntry>>(
      this.WATCHLIST_KEY,
      {},
    );
    const key = `${mediaType}:${id}`;
    if (record[key]) {
      delete record[key];
      this.writeJson(this.WATCHLIST_KEY, record);
    }
  }

  isOnWatchlist(mediaType: string, id: number): boolean {
    const record = this.readJson<Record<string, WatchlistEntry>>(
      this.WATCHLIST_KEY,
      {},
    );
    return !!record[`${mediaType}:${id}`];
  }

  // ── Favorites ────────────────────────────────────────────────────────────

  getFavorites(): FavoriteEntry[] {
    const list = this.readJson<FavoriteEntry[]>(this.FAVORITES_KEY, []);
    return list.slice(0, 4);
  }

  addFavorite(item: FavoriteEntry): void {
    const list = this.readMutable<FavoriteEntry[]>(this.FAVORITES_KEY, []);
    if (
      list.some((f) => f.id === item.id && f.media_type === item.media_type)
    ) {
      return;
    }
    if (list.length >= 4) {
      this.toast.showToast('Favorites are limited to 4 items.');
      return;
    }
    list.push(item);
    this.writeJson(this.FAVORITES_KEY, list);
  }

  removeFavorite(mediaType: string, id: number): void {
    const list = this.readMutable<FavoriteEntry[]>(this.FAVORITES_KEY, []);
    const next = list.filter(
      (f) => !(f.id === id && f.media_type === mediaType),
    );
    this.writeJson(this.FAVORITES_KEY, next);
  }

  reorderFavorites(ordered: FavoriteEntry[]): void {
    const seen = new Set<string>();
    const next: FavoriteEntry[] = [];
    ordered.forEach((item) => {
      const key = `${item.media_type}:${item.id}`;
      if (!seen.has(key) && next.length < 4) {
        seen.add(key);
        next.push(item);
      }
    });
    this.writeJson(this.FAVORITES_KEY, next);
  }

  // ── Lists ────────────────────────────────────────────────────────────────

  getLists(): UserList[] {
    const record = this.readJson<Record<string, UserList>>(this.LISTS_KEY, {});
    return Object.values(record)
      .filter((l) => !!l && typeof l === 'object' && Array.isArray(l.items))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  }

  getList(id: string): UserList | null {
    const record = this.readJson<Record<string, UserList>>(this.LISTS_KEY, {});
    return record[id] || null;
  }

  createList(name: string, description = ''): UserList {
    const record = this.readMutable<Record<string, UserList>>(this.LISTS_KEY, {});
    const list: UserList = {
      id: crypto.randomUUID(),
      name,
      description,
      createdAt: new Date().toISOString(),
      items: [],
    };
    record[list.id] = list;
    this.writeJson(this.LISTS_KEY, record);
    return list;
  }

  deleteList(id: string): void {
    const record = this.readMutable<Record<string, UserList>>(this.LISTS_KEY, {});
    if (record[id]) {
      delete record[id];
      this.writeJson(this.LISTS_KEY, record);
    }
  }

  addToList(listId: string, item: Omit<WatchlistEntry, 'addedAt'>): void {
    const record = this.readMutable<Record<string, UserList>>(this.LISTS_KEY, {});
    const list = record[listId];
    if (!list) {
      return;
    }
    const exists = list.items.some(
      (i) => i.id === item.id && i.media_type === item.media_type,
    );
    if (exists) {
      return;
    }
    const nextItem: WatchlistEntry = {
      ...item,
      addedAt: new Date().toISOString(),
    };
    record[listId] = { ...list, items: [...list.items, nextItem] };
    this.writeJson(this.LISTS_KEY, record);
  }

  removeFromList(listId: string, mediaType: string, id: number): void {
    const record = this.readMutable<Record<string, UserList>>(this.LISTS_KEY, {});
    const list = record[listId];
    if (!list) {
      return;
    }
    record[listId] = {
      ...list,
      items: list.items.filter(
        (item) => !(item.id === id && item.media_type === mediaType),
      ),
    };
    this.writeJson(this.LISTS_KEY, record);
  }

  // ── Settings ─────────────────────────────────────────────────────────────

  getSettings(): AppSettings {
    const settings = this.getSettingsRecord();
    return this.stripSettings(settings);
  }

  saveSetting<K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K],
  ): void {
    const settings = this.getSettingsRecord();
    const updated: SettingsRecord = { ...settings, [key]: value };
    this.writeJson(this.SETTINGS_KEY, updated);
  }

  // ── Bookmarked Lists ─────────────────────────────────────────────────────

  bookmarkList(list: any): void {
    const bookmarks = this.readMutable<any[]>(this.BOOKMARKED_LISTS_KEY, []);
    if (!bookmarks.some((b) => b.id === list.id)) {
      const coverItems = (list.items || [])
        .filter((i: any) => i.poster_path)
        .slice(0, 4)
        .map((i: any) => ({
          id: i.id,
          poster_path: i.poster_path,
          media_type: i.media_type,
        }));
      bookmarks.unshift({
        id: list.id,
        name: list.name,
        description: list.description || '',
        item_count: list.item_count || 0,
        favorite_count: list.favorite_count || 0,
        poster_path: list.poster_path || null,
        creator_username:
          list.created_by?.username || list.creator_username || '',
        items: coverItems,
      });
      this.writeJson(this.BOOKMARKED_LISTS_KEY, bookmarks);
    }
  }

  unbookmarkList(listId: string | number): void {
    const bookmarks = this.readMutable<any[]>(this.BOOKMARKED_LISTS_KEY, []);
    const next = bookmarks.filter((b) => String(b.id) !== String(listId));
    this.writeJson(this.BOOKMARKED_LISTS_KEY, next);
  }

  isListBookmarked(listId: string | number): boolean {
    const bookmarks = this.readJson<any[]>(this.BOOKMARKED_LISTS_KEY, []);
    return bookmarks.some((b) => String(b.id) === String(listId));
  }

  getBookmarkedLists(): any[] {
    return this.readJson<any[]>(this.BOOKMARKED_LISTS_KEY, []);
  }

  recordListView(list: any): void {
    let recent = this.readMutable<any[]>(this.RECENT_LISTS_KEY, []);
    recent = recent.filter((r) => r.id !== list.id);
    const coverItems = (list.items || [])
      .filter((i: any) => i.poster_path)
      .slice(0, 4)
      .map((i: any) => ({
        id: i.id,
        poster_path: i.poster_path,
        media_type: i.media_type,
      }));
    recent.unshift({
      id: list.id,
      name: list.name,
      description: list.description || '',
      item_count: list.item_count || 0,
      favorite_count: list.favorite_count || 0,
      poster_path: list.poster_path || null,
      creator_username:
        list.created_by?.username || list.creator_username || '',
      items: coverItems,
    });
    if (recent.length > 10) {
      recent = recent.slice(0, 10);
    }
    this.writeJson(this.RECENT_LISTS_KEY, recent);
  }

  getRecentlyViewedLists(): any[] {
    return this.readJson<any[]>(this.RECENT_LISTS_KEY, []);
  }

  // ── List Scroll Position ─────────────────────────────────────────────────

  saveListScrollState(
    listId: number,
    state: { scrollY: number; tmdbPage: number },
  ): void {
    const states = this.readMutable<
      Record<string, { scrollY: number; tmdbPage: number }>
    >(this.LIST_SCROLL_KEY, {});
    states[String(listId)] = state;
    this.writeJson(this.LIST_SCROLL_KEY, states);
  }

  getListScrollState(
    listId: number,
  ): { scrollY: number; tmdbPage: number } | null {
    const states = this.readJson<
      Record<string, { scrollY: number; tmdbPage: number }>
    >(this.LIST_SCROLL_KEY, {});
    return states[String(listId)] || null;
  }

  clearListScrollState(listId: number): void {
    const states = this.readMutable<
      Record<string, { scrollY: number; tmdbPage: number }>
    >(this.LIST_SCROLL_KEY, {});
    delete states[String(listId)];
    this.writeJson(this.LIST_SCROLL_KEY, states);
  }

  // ── Analytics ────────────────────────────────────────────────────────────

  public static calculateStreaks(dates: string[]): { currentStreak: number; longestStreak: number } {
    if (!dates.length) {
      return { currentStreak: 0, longestStreak: 0 };
    }
    const uniqueDays = Array.from(
      new Set(dates.map((d) => CalendarDate.toDateString(d)).filter((d): d is string => !!d)),
    ).sort();

    if (!uniqueDays.length) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    let longest = 1;
    let current = 1;

    for (let i = 1; i < uniqueDays.length; i++) {
      const diffDays = CalendarDate.diffDays(uniqueDays[i - 1], uniqueDays[i]);

      if (diffDays === 1) {
        current++;
        if (current > longest) longest = current;
      } else if (diffDays > 1) {
        current = 1;
      }
    }

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const lastDay = uniqueDays[uniqueDays.length - 1];
    const diffFromToday = CalendarDate.diffDays(lastDay, today);
    const isCurrentActive = diffFromToday === 0 || diffFromToday === 1;
    const activeCurrentStreak = isCurrentActive ? current : 0;

    return { currentStreak: activeCurrentStreak, longestStreak: Math.max(longest, activeCurrentStreak) };
  }

  public static calculateActivityHeatmap(
    watched: WatchedEntry[],
    targetYearOrDays?: string | number,
  ): { date: string; count: number; level: number; isToday?: boolean }[] {
    const dayCounts: Record<string, number> = {};
    watched.forEach((e) => {
      if (e.watchedAt && !e.dateUnknown && !e.approximateDate) {
        const day = CalendarDate.toDateString(e.watchedAt);
        if (day) {
          dayCounts[day] = (dayCounts[day] || 0) + 1;
        }
      }
    });

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const todayEpoch = CalendarDate.toEpochDays(todayStr);

    const isYear = typeof targetYearOrDays === 'string' && /^\d{4}$/.test(targetYearOrDays);

    let startEpoch: number;
    let endEpoch: number;

    if (isYear) {
      const year = parseInt(targetYearOrDays, 10);
      const startStr = `${year}-01-01`;
      const endStr = `${year}-12-31`;
      const yStartEpoch = CalendarDate.toEpochDays(startStr);
      const yEndEpoch = CalendarDate.toEpochDays(endStr);

      // Pad to Monday at start: in Unix epoch (1970-01-01 was Thursday = 3), Monday is ((epoch + 3) % 7 === 0)
      const startDow = ((yStartEpoch + 3) % 7 + 7) % 7; // 0=Mon, 6=Sun
      startEpoch = yStartEpoch - startDow;

      // Pad to Sunday at end
      const endDow = ((yEndEpoch + 3) % 7 + 7) % 7;
      endEpoch = yEndEpoch + (6 - endDow);
    } else {
      const days = typeof targetYearOrDays === 'number' ? targetYearOrDays : 364;
      endEpoch = todayEpoch;
      startEpoch = todayEpoch - (days - 1);
    }

    const result: { date: string; count: number; level: number; isToday?: boolean }[] = [];

    for (let targetEpoch = startEpoch; targetEpoch <= endEpoch; targetEpoch++) {
      // Convert epoch days to YYYY-MM-DD mathematically without timezone conversions
      const a = targetEpoch + 2440588 + 32044;
      const b = Math.floor((4 * a + 3) / 146097);
      const c = a - Math.floor((146097 * b) / 4);
      const d = Math.floor((4 * c + 3) / 1461);
      const e = c - Math.floor((1461 * d) / 4);
      const m = Math.floor((5 * e + 2) / 153);
      const day = e - Math.floor((153 * m + 2) / 5) + 1;
      const month = m + 3 - 12 * Math.floor(m / 10);
      const year = 100 * b + d - 4800 + Math.floor(m / 10);
      const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

      const count = dayCounts[dateStr] || 0;
      let level = 0;
      if (count === 1) level = 1;
      else if (count === 2) level = 2;
      else if (count === 3) level = 3;
      else if (count >= 4) level = 4;

      result.push({
        date: dateStr,
        count,
        level,
        isToday: dateStr === todayStr,
      });
    }

    return result;
  }

  public static calculateWeekdayDistribution(
    watched: WatchedEntry[],
  ): { day: string; count: number }[] {
    const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const counts = [0, 0, 0, 0, 0, 0, 0];

    watched.forEach((e) => {
      if (e.watchedAt && !e.dateUnknown && !e.approximateDate) {
        const dayIdx = CalendarDate.getWeekdayIndex(e.watchedAt);
        counts[dayIdx]++;
      }
    });

    return weekdays.map((day, idx) => ({ day, count: counts[idx] }));
  }

  public static calculateRuntimeDistribution(
    watched: WatchedEntry[],
  ): { range: string; count: number }[] {
    const buckets = [
      { range: '< 90m', count: 0 },
      { range: '90–120m', count: 0 },
      { range: '120–150m', count: 0 },
      { range: '150m+', count: 0 },
    ];

    watched.forEach((e) => {
      const mins = e.snapshot?.runtimeMinutes || (e.media_type === 'tv' ? 45 : 108);
      if (mins < 90) buckets[0].count++;
      else if (mins <= 120) buckets[1].count++;
      else if (mins <= 150) buckets[2].count++;
      else buckets[3].count++;
    });

    return buckets;
  }

  public static calculateControversialPicks(
    watched: WatchedEntry[],
  ): {
    crowdDeltaAverage: number | null;
    contrarianScore: number | null;
    generosityScore: number | null;
    controversialPicks: CrowdDeltaItem[];
    highestAboveCrowd: CrowdDeltaItem[];
    highestBelowCrowd: CrowdDeltaItem[];
  } {
    const scored: CrowdDeltaItem[] = [];
    let deltaSum = 0;
    let absDeltaSum = 0;

    watched.forEach((e) => {
      if (typeof e.rating === 'number' && e.snapshot?.tmdbVoteAverage) {
        const tmdbRating = Number((e.snapshot.tmdbVoteAverage / 2).toFixed(1));
        const delta = Number((e.rating - tmdbRating).toFixed(1));
        deltaSum += delta;
        absDeltaSum += Math.abs(delta);
        scored.push({
          id: e.id,
          title: e.title,
          userRating: e.rating,
          tmdbRating,
          delta,
        });
      }
    });

    scored.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const crowdDeltaAverage = scored.length ? Number((deltaSum / scored.length).toFixed(2)) : null;
    const contrarianScore = scored.length ? Number((absDeltaSum / scored.length).toFixed(2)) : null;
    const generosityScore = crowdDeltaAverage;

    const controversialPicks = scored.slice(0, 5);
    const highestAboveCrowd = [...scored].filter((s) => s.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5);
    const highestBelowCrowd = [...scored].filter((s) => s.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5);

    return {
      crowdDeltaAverage,
      contrarianScore,
      generosityScore,
      controversialPicks,
      highestAboveCrowd,
      highestBelowCrowd,
    };
  }

  getStats(yearFilter?: string): UserStats {
    // Defensive copy: malformed stored fields (bad snapshot, non-string dates, ...) are
    // normalised here so one corrupt entry can't poison the stats with NaN or throw.
    const allWatched: WatchedEntry[] = Object.values(this.getWatched())
      .filter((e) => !!e && typeof e === 'object')
      .map((e) => ({
        ...e,
        watchedAt: typeof e.watchedAt === 'string' ? e.watchedAt : null,
        tags: UserDataService.stringArray(e.tags),
        snapshot: UserDataService.cleanSnapshot(e.snapshot),
      }));

    // Compute all years for dropdown
    const yearsSet = new Set<string>();
    allWatched.forEach((e) => {
      if (e.watchedAt && !e.dateUnknown && !e.approximateDate) {
        const year = CalendarDate.getYear(e.watchedAt);
        if (year) {
          yearsSet.add(year);
        }
      }
    });
    const availableYears = Array.from(yearsSet).sort().reverse();

    // Filter by year if requested
    const watched = (yearFilter && yearFilter !== 'all')
      ? allWatched.filter((e) => e.watchedAt && !e.dateUnknown && !e.approximateDate && e.watchedAt.startsWith(yearFilter))
      : allWatched;

    const totalWatched = watched.length;
    const totalMovies = watched.filter((e) => e.media_type === 'movie').length;
    const totalTv = watched.filter((e) => e.media_type === 'tv').length;
    const undatedCount = allWatched.filter((e) => e.dateUnknown || !e.watchedAt || e.approximateDate).length;

    // Movie Watch Time (exact from known runtimes; each viewing/rewatch contributes)
    const movieEntries = watched.filter((e) => e.media_type === 'movie');
    const tvEntries = watched.filter((e) => e.media_type === 'tv');

    let knownMovieMinutes = 0;
    let knownMovieCount = 0;
    movieEntries.forEach((entry) => {
      if (entry.snapshot?.runtimeMinutes && entry.snapshot.runtimeMinutes > 0) {
        knownMovieMinutes += entry.snapshot.runtimeMinutes;
        knownMovieCount++;
      }
    });

    const avgKnownMovieRuntime = knownMovieCount > 0 ? (knownMovieMinutes / knownMovieCount) : 108;
    const unknownMovieCount = movieEntries.length - knownMovieCount;
    const estimatedMovieMinutes = knownMovieMinutes + (unknownMovieCount * avgKnownMovieRuntime);

    // TV Watch Time (sum of episodes actually watched)
    const settings = this.getSettingsRecord();
    const episodeMap: Record<string, boolean> = UserDataService.isRecord(settings.episodeWatched)
      ? settings.episodeWatched
      : {};
    let tvEpisodesWatchedMinutes = 0;
    let episodesWatchedCount = 0;
    let tvEstimatedTotalMinutes = 0;

    tvEntries.forEach((entry) => {
      const showPrefix = `${entry.id}-`;
      const watchedEpKeys = Object.keys(episodeMap).filter((k) => k.startsWith(showPrefix) && episodeMap[k]);
      const defaultEpRuntime = entry.snapshot?.runtimeMinutes || (entry.snapshot?.episodeRuntimes?.[0]) || 45;
      const rewatchMultiplier = entry.rewatch ? 2 : 1;

      if (watchedEpKeys.length > 0) {
        episodesWatchedCount += watchedEpKeys.length;
        const showMinutes = watchedEpKeys.length * defaultEpRuntime * rewatchMultiplier;
        tvEpisodesWatchedMinutes += showMinutes;
        tvEstimatedTotalMinutes += showMinutes;
      } else {
        const epCount = entry.snapshot?.numberOfEpisodes || 10;
        const showMinutes = epCount * defaultEpRuntime * rewatchMultiplier;
        tvEstimatedTotalMinutes += showMinutes;
      }
    });

    const totalMinutesKnown = knownMovieMinutes + tvEpisodesWatchedMinutes;
    const totalHoursKnown = Number((totalMinutesKnown / 60).toFixed(1));
    const totalMinutesEstimated = estimatedMovieMinutes + tvEstimatedTotalMinutes;
    const totalHoursEstimated = Number((totalMinutesEstimated / 60).toFixed(1));

    const knownRuntimeCount = knownMovieCount + (episodesWatchedCount > 0 ? tvEntries.length : 0);
    const knownRuntimePercentage = totalWatched > 0 ? Math.round((knownRuntimeCount / totalWatched) * 100) : 100;

    const rated = watched.filter((e) => typeof e.rating === 'number');
    const averageRating = rated.length
      ? Number(
          (
            rated.reduce((sum, e) => sum + (e.rating || 0), 0) / rated.length
          ).toFixed(2),
        )
      : null;

    const ratingsDistribution: Record<string, number> = {};
    for (let i = 0.5; i <= 5; i += 0.5) {
      ratingsDistribution[i.toFixed(1)] = 0;
    }
    watched.forEach((entry) => {
      if (typeof entry.rating === 'number') {
        const key = entry.rating.toFixed(1);
        if (ratingsDistribution[key] !== undefined) {
          ratingsDistribution[key] += 1;
        }
      }
    });

    const selectedYearNumber = (yearFilter && yearFilter !== 'all') ? parseInt(yearFilter, 10) : undefined;
    const watchedByMonth = this.buildWatchedByMonth(watched, selectedYearNumber);

    // Compute real genres from snapshots if present, otherwise fall back to entry tags
    const genreCounts: Record<string, number> = {};
    const genreRatingSum: Record<string, number> = {};
    const genreRatingCount: Record<string, number> = {};

    watched.forEach((entry) => {
      const genres = (entry.snapshot?.genres && entry.snapshot.genres.length > 0)
        ? entry.snapshot.genres.map((g) => g.name).filter(Boolean)
        : (entry.tags || []);

      genres.forEach((name) => {
        if (!name) return;
        genreCounts[name] = (genreCounts[name] || 0) + 1;
        if (typeof entry.rating === 'number') {
          genreRatingSum[name] = (genreRatingSum[name] || 0) + entry.rating;
          genreRatingCount[name] = (genreRatingCount[name] || 0) + 1;
        }
      });
    });

    const topGenres = Object.entries(genreCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const genreAverages = Object.entries(genreRatingCount)
      .map(([name, count]) => ({
        name,
        count,
        avgRating: Number((genreRatingSum[name] / count).toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Grades: one per title, taken from its latest entry in the selected period
    const latestByTitle = new Map<string, WatchedEntry>();
    watched.forEach((e) => {
      const key = `${e.media_type}:${e.id}`;
      const prev = latestByTitle.get(key);
      if (!prev) {
        latestByTitle.set(key, e);
        return;
      }
      const newer = prev.dateUnknown && !e.dateUnknown
        ? true
        : !prev.dateUnknown && e.dateUnknown
          ? false
          : (e.watchedAt || '').localeCompare(prev.watchedAt || '') > 0;
      if (newer) {
        latestByTitle.set(key, e);
      }
    });
    const gradeCounts: Record<Grade, number> = { like: 0, meh: 0, dislike: 0 };
    latestByTitle.forEach((e) => {
      const g = gradeOf(e);
      if (g) {
        gradeCounts[g] += 1;
      }
    });
    const gradedTotal = GRADES.reduce((sum, g) => sum + gradeCounts[g], 0);
    const likedPercent = gradedTotal > 0 ? Math.round((100 * gradeCounts.like) / gradedTotal) : null;
    const likedCount = gradeCounts.like;

    // Rewatches
    const rewatches = watched.filter((e) => e.rewatch).length;
    const firstWatches = totalWatched - rewatches;
    const rewatchPercentage = totalWatched > 0 ? Math.round((rewatches / totalWatched) * 100) : 0;

    // Decades distribution and averages
    const decadeCounts: Record<string, number> = {};
    const decadeRatingSum: Record<string, number> = {};
    const decadeRatingCount: Record<string, number> = {};

    watched.forEach((e) => {
      const year = e.snapshot?.releaseYear || (e.release_date ? parseInt(e.release_date.slice(0, 4), 10) : undefined);
      if (year && year >= 1900 && year <= 2099) {
        const dec = `${Math.floor(year / 10) * 10}s`;
        decadeCounts[dec] = (decadeCounts[dec] || 0) + 1;
        if (typeof e.rating === 'number') {
          decadeRatingSum[dec] = (decadeRatingSum[dec] || 0) + e.rating;
          decadeRatingCount[dec] = (decadeRatingCount[dec] || 0) + 1;
        }
      }
    });

    const decades = Object.entries(decadeCounts)
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade.localeCompare(b.decade));

    const decadeAverages = Object.entries(decadeRatingCount)
      .map(([decade, count]) => ({
        decade,
        count,
        avgRating: Number((decadeRatingSum[decade] / count).toFixed(1)),
      }))
      .sort((a, b) => a.decade.localeCompare(b.decade));

    // Metadata coverage
    const enrichedEntries = watched.filter(
      (e) =>
        !!e.snapshot &&
        (!!e.snapshot.directors ||
          !!e.snapshot.genres ||
          e.snapshot.runtimeMinutes !== undefined ||
          !!e.snapshot.originalLanguage),
    );
    const enrichedCount = enrichedEntries.length;
    const coveragePercentage =
      totalWatched > 0 ? Math.round((enrichedCount / totalWatched) * 100) : 100;
    const coverageNotice =
      enrichedCount < totalWatched
        ? `Based on ${enrichedCount} of ${totalWatched} titles, enriching the rest`
        : undefined;

    // Top Directors (aggregated by TMDb person id, fallback to name; min 3 ratings for avgRating)
    const personPhotos = this.readJson<Record<string, string>>(this.PERSON_PHOTOS_KEY, {});
    const directorMap = new Map<
      string | number,
      { id?: number; name: string; count: number; ratings: number[]; profilePath?: string | null }
    >();
    watched.forEach((e) => {
      e.snapshot?.directors?.forEach((d) => {
        if (!d.id && !d.name) return;
        const key = d.id ?? d.name;
        const photo = d.profilePath || (d.id ? personPhotos[String(d.id)] : null) || (d.name ? personPhotos[d.name] : null) || null;
        const current = directorMap.get(key) || {
          id: d.id,
          name: d.name,
          count: 0,
          ratings: [],
          profilePath: photo,
        };
        current.count++;
        if (photo && !current.profilePath) {
          current.profilePath = photo;
        }
        if (typeof e.rating === 'number') current.ratings.push(e.rating);
        directorMap.set(key, current);
      });
    });
    const topDirectors = Array.from(directorMap.values())
      .map((data) => ({
        id: data.id,
        name: data.name,
        count: data.count,
        profilePath: data.profilePath || null,
        avgRating:
          data.ratings.length >= 3
            ? Number(
                (
                  data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length
                ).toFixed(1),
              )
            : null,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Top Cast, Actors & Actresses (aggregated by TMDb person id, fallback to name; min 3 ratings for avgRating)
    const castMap = new Map<
      string | number,
      { id?: number; name: string; count: number; ratings: number[]; profilePath?: string | null; gender?: number }
    >();
    watched.forEach((e) => {
      e.snapshot?.topCast?.forEach((c) => {
        if (!c.id && !c.name) return;
        const key = c.id ?? c.name;
        const photo = c.profilePath || (c.id ? personPhotos[String(c.id)] : null) || (c.name ? personPhotos[c.name] : null) || null;
        const current = castMap.get(key) || {
          id: c.id,
          name: c.name,
          count: 0,
          ratings: [],
          profilePath: photo,
          gender: c.gender,
        };
        current.count++;
        if (photo && !current.profilePath) {
          current.profilePath = photo;
        }
        if (typeof c.gender === 'number' && c.gender > 0 && (!current.gender || current.gender === 0)) {
          current.gender = c.gender;
        }
        if (typeof e.rating === 'number') current.ratings.push(e.rating);
        castMap.set(key, current);
      });
    });

    const formatPerson = (data: {
      id?: number;
      name: string;
      count: number;
      ratings: number[];
      profilePath?: string | null;
      gender?: number;
    }) => ({
      id: data.id,
      name: data.name,
      count: data.count,
      profilePath: data.profilePath || null,
      gender: data.gender,
      avgRating:
        data.ratings.length >= 3
          ? Number(
              (
                data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length
              ).toFixed(1),
            )
          : null,
    });

    const allCast = Array.from(castMap.values()).map(formatPerson).sort((a, b) => b.count - a.count);
    const topCast = allCast.slice(0, 10);
    const topActors = allCast.filter((c) => c.gender === 2).slice(0, 10);
    const topActresses = allCast.filter((c) => c.gender === 1).slice(0, 10);

    // Activity heatmap & streaks
    const activityHeatmap = UserDataService.calculateActivityHeatmap(watched, yearFilter);
    const validDates = watched
      .filter((e) => e.watchedAt && !e.dateUnknown && !e.approximateDate)
      .map((e) => e.watchedAt!);
    const { currentStreak, longestStreak } = UserDataService.calculateStreaks(validDates);

    // Weekdays
    const watchedByWeekday = UserDataService.calculateWeekdayDistribution(watched);

    // Runtime distribution
    const runtimeDistribution = UserDataService.calculateRuntimeDistribution(watched);

    // Production countries & languages (never defaulting missing languages)
    const countryCounts: Record<string, number> = {};
    const langCounts: Record<string, number> = {};
    watched.forEach((e) => {
      (e.snapshot?.productionCountries || []).forEach((c) => {
        if (c) countryCounts[c] = (countryCounts[c] || 0) + 1;
      });
      if (e.snapshot?.originalLanguage) {
        langCounts[e.snapshot.originalLanguage] = (langCounts[e.snapshot.originalLanguage] || 0) + 1;
      }
    });

    const productionCountries = Object.entries(countryCounts)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);

    const languages = Object.entries(langCounts)
      .map(([language, count]) => ({ language, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Crowd Delta & Controversy
    const {
      crowdDeltaAverage,
      contrarianScore,
      generosityScore,
      controversialPicks,
      highestAboveCrowd,
      highestBelowCrowd,
    } = UserDataService.calculateControversialPicks(watched);

    // Metric-level coverage
    const coveredDirectors = watched.filter((e) => (e.snapshot?.directors?.length || 0) > 0).length;
    const coveredCast = watched.filter((e) => (e.snapshot?.topCast?.length || 0) > 0).length;
    const coveredGenres = watched.filter((e) => (e.snapshot?.genres?.length || 0) > 0 || (e.tags?.length || 0) > 0).length;
    const coveredLanguages = watched.filter((e) => !!e.snapshot?.originalLanguage).length;
    const coveredCountries = watched.filter((e) => (e.snapshot?.productionCountries?.length || 0) > 0).length;
    const coveredRuntimes = knownRuntimeCount;
    const coveredDates = watched.filter((e) => !e.dateUnknown && !!e.watchedAt && !e.approximateDate).length;

    const makeCoverage = (covered: number, total: number): MetricCoverage => ({
      covered,
      total,
      percent: total > 0 ? Math.round((covered / total) * 100) : 100,
    });

    const coverage: MetricCoverageSummary = {
      directors: makeCoverage(coveredDirectors, totalWatched),
      cast: makeCoverage(coveredCast, totalWatched),
      genres: makeCoverage(coveredGenres, totalWatched),
      languages: makeCoverage(coveredLanguages, totalWatched),
      countries: makeCoverage(coveredCountries, totalWatched),
      runtimes: makeCoverage(coveredRuntimes, totalWatched),
      dates: makeCoverage(coveredDates, totalWatched),
    };

    // TV Analytics
    const episodeTotalWatched = episodesWatchedCount > 0 ? episodesWatchedCount : Object.values(episodeMap).filter(Boolean).length;
    const tvShowIds = new Set(Object.keys(episodeMap).map((k) => k.split('-')[0]));
    const inProgressShows = tvShowIds.size;
    const tvAnalytics = {
      episodesWatched: episodeTotalWatched,
      completedSeasons: Math.floor(episodeTotalWatched / 10), // approximate full season equivalent
      inProgressShows,
      totalTvHours: Number(((episodesWatchedCount > 0 ? tvEpisodesWatchedMinutes : tvEstimatedTotalMinutes) / 60).toFixed(1)),
    };

    // Watchlist Health
    const watchlist = this.getWatchlist();
    const now = new Date().getTime();
    let totalAgeMs = 0;
    const agesDays: number[] = [];
    let backlogMinutes = 0;
    watchlist.forEach((w) => {
      const parsedAdded = typeof w.addedAt === 'string' ? Date.parse(w.addedAt) : NaN;
      const addedTime = Number.isFinite(parsedAdded) ? parsedAdded : now;
      const ageMs = Math.max(0, now - addedTime);
      totalAgeMs += ageMs;
      agesDays.push(Math.round(ageMs / (1000 * 60 * 60 * 24)));
      const wRuntime = UserDataService.cleanSnapshot(w.snapshot)?.runtimeMinutes;
      backlogMinutes += wRuntime && wRuntime > 0 ? wRuntime : 108;
    });
    agesDays.sort((a, b) => a - b);
    const medianAgeDays = agesDays.length === 0 ? 0 : agesDays[Math.floor(agesDays.length / 2)];
    const oldestAgeDays = agesDays.length === 0 ? 0 : agesDays[agesDays.length - 1];
    const averageAgeDays = watchlist.length ? Math.round(totalAgeMs / (watchlist.length * 1000 * 60 * 60 * 24)) : 0;
    const totalPotential = totalWatched + watchlist.length;
    const completionRate = totalPotential > 0 ? Math.round((totalWatched / totalPotential) * 100) : 0;
    const runtimeToClearHours = Number((backlogMinutes / 60).toFixed(1));

    const watchlistHealth = {
      totalItems: watchlist.length,
      completionRate,
      medianAgeDays,
      averageAgeDays,
      oldestAgeDays,
      runtimeToClearHours,
    };

    return {
      totalWatched,
      totalMovies,
      totalTv,
      totalHoursEstimated,
      totalHoursKnown,
      knownRuntimeCount,
      knownRuntimePercentage,
      averageRating,
      ratingsDistribution,
      watchedByMonth,
      topGenres,
      likedCount,
      gradeCounts,
      likedPercent,
      rewatches,
      firstWatches,
      rewatchPercentage,
      decades,
      topDirectors,
      topCast,
      topActors,
      topActresses,
      availableYears,
      undatedCount,
      enrichedCount,
      coveragePercentage,
      coverageNotice,
      coverage,
      activityHeatmap,
      currentStreak,
      longestStreak,
      watchedByWeekday,
      runtimeDistribution,
      productionCountries,
      languages,
      crowdDeltaAverage,
      contrarianScore,
      generosityScore,
      controversialPicks,
      highestAboveCrowd,
      highestBelowCrowd,
      genreAverages,
      decadeAverages,
      tvAnalytics,
      watchlistHealth,
    };
  }

  public pickWatchlistRoulette(): WatchlistEntry | null {
    const watchlist = this.getWatchlist();
    if (!watchlist.length) {
      return null;
    }
    const idx = Math.floor(Math.random() * watchlist.length);
    return watchlist[idx];
  }

  // ── Episode Helpers ──────────────────────────────────────────────────────

  isEpisodeWatched(tvId: number, season: number, episode: number): boolean {
    const settings = this.getSettingsRecord();
    const map = settings.episodeWatched || {};
    return !!map[`${tvId}-${season}-${episode}`];
  }

  toggleEpisodeWatched(tvId: number, season: number, episode: number): boolean {
    const settings = this.getSettingsRecord();
    const map = { ...(settings.episodeWatched || {}) };
    const key = `${tvId}-${season}-${episode}`;
    map[key] = !map[key];
    const updated: SettingsRecord = { ...settings, episodeWatched: map };
    this.writeJson(this.SETTINGS_KEY, updated);
    return map[key];
  }

  markSeasonWatched(tvId: number, season: number, episodes: number[]): void {
    const settings = this.getSettingsRecord();
    const map = { ...(settings.episodeWatched || {}) };
    episodes.forEach((ep) => {
      map[`${tvId}-${season}-${ep}`] = true;
    });
    const updated: SettingsRecord = { ...settings, episodeWatched: map };
    this.writeJson(this.SETTINGS_KEY, updated);
  }

  unmarkSeasonWatched(tvId: number, season: number, episodes: number[]): void {
    const settings = this.getSettingsRecord();
    const map = { ...(settings.episodeWatched || {}) };
    episodes.forEach((ep) => {
      delete map[`${tvId}-${season}-${ep}`];
    });
    const updated: SettingsRecord = { ...settings, episodeWatched: map };
    this.writeJson(this.SETTINGS_KEY, updated);
  }

  isSeasonFullyWatched(tvId: number, season: number, episodeCount: number): boolean {
    if (!episodeCount || episodeCount <= 0) {
      return false;
    }
    const settings = this.getSettingsRecord();
    const map = settings.episodeWatched || {};
    for (let ep = 1; ep <= episodeCount; ep++) {
      if (!map[`${tvId}-${season}-${ep}`]) {
        return false;
      }
    }
    return true;
  }

  // ── Export / Import Backup ───────────────────────────────────────────────

  exportBackup(): string {
    // The TMDB API key is a credential: it never leaves the device in a backup.
    const { tmdbApiKey: _tmdbApiKey, ...settings } = this.getSettingsRecord();
    const backup = {
      app: 'Open Movie Tracker',
      version: this.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        [this.PROFILE_KEY]: this.getProfile(),
        [this.WATCHED_KEY]: this.getWatched(),
        [this.WATCHLIST_KEY]: this.readJson(this.WATCHLIST_KEY, {}),
        [this.FAVORITES_KEY]: this.getFavorites(),
        [this.LISTS_KEY]: this.readJson(this.LISTS_KEY, {}),
        [this.SETTINGS_KEY]: settings,
        [this.BOOKMARKED_LISTS_KEY]: this.getBookmarkedLists(),
        [this.RECENT_LISTS_KEY]: this.getRecentlyViewedLists(),
      },
    };
    return JSON.stringify(backup, null, 2);
  }

  /**
   * Imports a backup produced by exportBackup().
   *
   * - `merge`: imported items are added to / overwrite existing data.
   * - `replace`: the sections watched, watchlist, favorites, lists and settings are
   *   replaced by the file's content. Sections ABSENT from the file are cleared too
   *   (settings fall back to defaults; the TMDB API key, which is never exported, is
   *   kept). The profile is only changed when the file contains one.
   *
   * Every item is validated and sanitised; invalid items are skipped and counted.
   * An in-memory snapshot of every touched key is taken first; on any failed write or
   * exception the exact previous state is restored (keys that did not exist are removed).
   */
  importBackup(rawJson: string, mode: 'merge' | 'replace' = 'merge'): ImportResult {
    let parsed: any;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return { success: false, message: 'Invalid JSON file format.' };
    }

    if (!UserDataService.isRecord(parsed)) {
      return { success: false, message: 'Backup file is empty or corrupted.' };
    }

    const payload: Record<string, unknown> = UserDataService.isRecord(parsed.data)
      ? (parsed.data as Record<string, unknown>)
      : parsed;
    const has = (key: string): boolean => Object.prototype.hasOwnProperty.call(payload, key);
    const section = (key: string): unknown => (has(key) ? payload[key] : undefined);
    const isSection = (v: unknown): boolean => Array.isArray(v) || UserDataService.isRecord(v);

    const watchedIn = section(this.WATCHED_KEY);
    const watchlistIn = section(this.WATCHLIST_KEY);
    const favoritesIn = section(this.FAVORITES_KEY);
    const listsIn = section(this.LISTS_KEY);
    const settingsIn = section(this.SETTINGS_KEY);
    const profileIn = section(this.PROFILE_KEY);

    const recognised =
      isSection(watchedIn) ||
      isSection(watchlistIn) ||
      Array.isArray(favoritesIn) ||
      isSection(listsIn) ||
      UserDataService.isRecord(settingsIn) ||
      UserDataService.isRecord(profileIn);
    if (!recognised) {
      return { success: false, message: 'This file isn\'t an Open Movie Tracker backup.' };
    }

    const counts = { watched: 0, watchlist: 0, favorites: 0, lists: 0 };
    let skipped = 0;
    const REMOVE = Symbol('remove');
    const writes: Array<[string, unknown]> = [];

    try {
      // 1. Watched
      if (isSection(watchedIn)) {
        const target: Record<string, WatchedEntry> = mode === 'replace' ? {} : this.readMutable<Record<string, WatchedEntry>>(this.WATCHED_KEY, {});
        const incoming = watchedIn as Record<string, unknown>;
        Object.keys(incoming).forEach((k) => {
          if (!UserDataService.isSafeKey(k)) {
            skipped++;
            return;
          }
          const entry = this.sanitizeWatchedEntry(incoming[k]);
          if (!entry) {
            skipped++;
            return;
          }
          target[entry.entryId] = entry;
          counts.watched++;
        });
        writes.push([this.WATCHED_KEY, target]);
      } else if (mode === 'replace') {
        writes.push([this.WATCHED_KEY, {}]);
      }

      // 2. Watchlist
      if (isSection(watchlistIn)) {
        const target: Record<string, WatchlistEntry> = mode === 'replace' ? {} : this.readMutable<Record<string, WatchlistEntry>>(this.WATCHLIST_KEY, {});
        const incoming = watchlistIn as Record<string, unknown>;
        Object.keys(incoming).forEach((k) => {
          const item = UserDataService.isSafeKey(k) ? this.sanitizeWatchlistEntry(incoming[k]) : null;
          if (!item) {
            skipped++;
            return;
          }
          target[`${item.media_type}:${item.id}`] = item;
          counts.watchlist++;
        });
        writes.push([this.WATCHLIST_KEY, target]);
      } else if (mode === 'replace') {
        writes.push([this.WATCHLIST_KEY, {}]);
      }

      // 3. Favorites
      if (Array.isArray(favoritesIn)) {
        const target: FavoriteEntry[] = mode === 'replace' ? [] : [...this.getFavorites()];
        const seen = new Set(target.map((f) => `${f.media_type}:${f.id}`));
        favoritesIn.forEach((raw: unknown) => {
          const item = this.sanitizeFavorite(raw);
          if (!item) {
            skipped++;
            return;
          }
          const key = `${item.media_type}:${item.id}`;
          if (seen.has(key)) {
            return;
          }
          if (target.length >= 4) {
            skipped++;
            return;
          }
          seen.add(key);
          target.push(item);
          counts.favorites++;
        });
        writes.push([this.FAVORITES_KEY, target]);
      } else if (mode === 'replace') {
        writes.push([this.FAVORITES_KEY, []]);
      }

      // 4. Custom lists
      if (isSection(listsIn)) {
        const target: Record<string, UserList> = mode === 'replace' ? {} : this.readMutable<Record<string, UserList>>(this.LISTS_KEY, {});
        const incoming = listsIn as Record<string, unknown>;
        Object.keys(incoming).forEach((k) => {
          const raw = incoming[k];
          if (!UserDataService.isSafeKey(k) || !UserDataService.isRecord(raw) || typeof raw.name !== 'string' || !raw.name) {
            skipped++;
            return;
          }
          const rawId = typeof raw.id === 'string' && raw.id ? (raw.id as string) : k;
          const id = UserDataService.isSafeKey(rawId) ? rawId : k;
          const items: WatchlistEntry[] = [];
          (Array.isArray(raw.items) ? (raw.items as unknown[]) : []).forEach((it) => {
            const clean = this.sanitizeWatchlistEntry(it);
            if (clean) {
              items.push(clean);
            } else {
              skipped++;
            }
          });
          target[id] = {
            id,
            name: String(raw.name),
            description: typeof raw.description === 'string' ? raw.description : '',
            createdAt: UserDataService.isoOrNow(raw.createdAt),
            items,
          };
          counts.lists++;
        });
        writes.push([this.LISTS_KEY, target]);
      } else if (mode === 'replace') {
        writes.push([this.LISTS_KEY, {}]);
      }

      // 5. Profile (only when present in the file)
      if (UserDataService.isRecord(profileIn)) {
        const current = this.getProfile();
        const next: UserProfile = { ...current };
        if (typeof profileIn.displayName === 'string' && profileIn.displayName) {
          next.displayName = profileIn.displayName.slice(0, 50);
        }
        if (typeof profileIn.bio === 'string') {
          next.bio = profileIn.bio.slice(0, 500);
        }
        writes.push([this.PROFILE_KEY, next]);
      }

      // 6. Settings (full record, validated per field; the TMDB API key is never imported)
      if (UserDataService.isRecord(settingsIn)) {
        const current = this.getSettingsRecord();
        const base: SettingsRecord =
          mode === 'replace' ? { ...this.buildDefaultSettings(), tmdbApiKey: current.tmdbApiKey } : { ...current };
        const patch = this.sanitizeSettings(settingsIn);
        const merged: SettingsRecord = { ...base, ...patch };
        if (patch.episodeWatched) {
          merged.episodeWatched = mode === 'replace' ? patch.episodeWatched : { ...(base.episodeWatched || {}), ...patch.episodeWatched };
        } else if (mode === 'replace') {
          delete merged.episodeWatched;
        }
        writes.push([this.SETTINGS_KEY, merged]);
      } else if (mode === 'replace') {
        const current = this.getSettingsRecord();
        writes.push([this.SETTINGS_KEY, { ...this.buildDefaultSettings(), tmdbApiKey: current.tmdbApiKey }]);
      }

      if (mode === 'replace') {
        // Entries are replaced wholesale, so metadata backfill progress no longer applies.
        writes.push([this.BACKFILL_STATUS_KEY, REMOVE]);
      }
    } catch (e: any) {
      return { success: false, message: `Import failed: ${e?.message || 'unknown error'}` };
    }

    // In-memory safety snapshot of every key we are about to touch (null = key was absent).
    const touched = writes.map(([key]) => key);
    const snapshot = new Map<string, string | null>();
    try {
      touched.forEach((key) => snapshot.set(key, localStorage.getItem(key)));
    } catch (e: any) {
      return { success: false, message: `Import failed: ${e?.message || 'unknown error'}` };
    }

    let failed = false;
    try {
      for (const [key, value] of writes) {
        if (value === REMOVE) {
          localStorage.removeItem(key);
        } else if (!this.writeJson(key, value)) {
          failed = true;
          break;
        }
      }
    } catch {
      failed = true;
    }

    if (failed) {
      this.restoreRawSnapshot(snapshot);
      return {
        success: false,
        message: 'Import failed: couldn\'t save, storage is full. Nothing was changed.',
      };
    }

    const imported = counts.watched + counts.watchlist + counts.favorites + counts.lists;
    return {
      success: true,
      message: `Imported ${imported}, skipped ${skipped}`,
      importedCounts: counts,
      skippedCount: skipped,
    };
  }

  /** Restores raw localStorage strings exactly; keys that were absent are removed. */
  private restoreRawSnapshot(snapshot: Map<string, string | null>): void {
    snapshot.forEach((raw, key) => {
      try {
        if (raw === null) {
          localStorage.removeItem(key);
        } else {
          try {
            localStorage.setItem(key, raw);
          } catch {
            this.purgeTmdbCache();
            localStorage.setItem(key, raw);
          }
        }
      } catch {
        // best effort
      }
      this.inMemoryCache.delete(key);
    });
  }

  private static readonly UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  private static isSafeKey(key: string): boolean {
    return !UserDataService.UNSAFE_KEYS.has(key);
  }

  private static isRecord(v: unknown): v is Record<string, unknown> {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  private static positiveInt(v: unknown): number | null {
    return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null;
  }

  private static finiteNumber(v: unknown): number | undefined {
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  }

  private static mediaType(v: unknown): 'movie' | 'tv' | null {
    return v === 'movie' || v === 'tv' ? v : null;
  }

  private static optString(v: unknown): string | undefined {
    return typeof v === 'string' && v ? v : undefined;
  }

  private static isoOrNow(v: unknown): string {
    return typeof v === 'string' && v && !isNaN(Date.parse(v)) ? v : new Date().toISOString();
  }

  private static stringArray(v: unknown): string[] {
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  }

  private sanitizeWatchedEntry(raw: unknown): WatchedEntry | null {
    if (!UserDataService.isRecord(raw)) return null;
    const id = UserDataService.positiveInt(raw.id);
    const mediaType = UserDataService.mediaType(raw.media_type);
    if (id === null || mediaType === null || typeof raw.title !== 'string' || !raw.title) {
      return null;
    }
    const entryId =
      typeof raw.entryId === 'string' && raw.entryId && UserDataService.isSafeKey(raw.entryId)
        ? raw.entryId
        : crypto.randomUUID();
    const watchedAt = typeof raw.watchedAt === 'string' ? CalendarDate.toDateString(raw.watchedAt) : null;
    const dateUnknown = watchedAt === null;
    const entry: WatchedEntry = {
      entryId,
      id,
      media_type: mediaType,
      title: raw.title,
      poster_path: typeof raw.poster_path === 'string' && raw.poster_path ? raw.poster_path : null,
      watchedAt,
      dateUnknown,
      approximateDate: dateUnknown ? false : raw.approximateDate === true,
      rewatch: raw.rewatch === true,
      rating: this.normalizeRating(typeof raw.rating === 'number' ? raw.rating : null),
      review: typeof raw.review === 'string' ? raw.review.slice(0, 20000) : '',
      tags: UserDataService.stringArray(raw.tags),
      liked: raw.liked === true,
    };
    if (raw.importerCreated === true) entry.importerCreated = true;
    if (raw.userEdited === true) entry.userEdited = true;
    const sourceKey = UserDataService.optString(raw.sourceKey);
    if (sourceKey) entry.sourceKey = sourceKey;
    const releaseDate = UserDataService.optString(raw.release_date);
    if (releaseDate) entry.release_date = releaseDate;
    const firstAir = UserDataService.optString(raw.first_air_date);
    if (firstAir) entry.first_air_date = firstAir;
    const snapshot = UserDataService.cleanSnapshot(raw.snapshot);
    if (snapshot) entry.snapshot = snapshot;
    return entry;
  }

  private sanitizeWatchlistEntry(raw: unknown): WatchlistEntry | null {
    if (!UserDataService.isRecord(raw)) return null;
    const id = UserDataService.positiveInt(raw.id);
    const mediaType = UserDataService.mediaType(raw.media_type);
    if (id === null || mediaType === null) return null;
    const entry: WatchlistEntry = {
      id,
      media_type: mediaType,
      title: typeof raw.title === 'string' ? raw.title : '',
      poster_path: typeof raw.poster_path === 'string' && raw.poster_path ? raw.poster_path : null,
      addedAt: UserDataService.isoOrNow(raw.addedAt),
    };
    const releaseDate = UserDataService.optString(raw.release_date);
    if (releaseDate) entry.release_date = releaseDate;
    const firstAir = UserDataService.optString(raw.first_air_date);
    if (firstAir) entry.first_air_date = firstAir;
    const snapshot = UserDataService.cleanSnapshot(raw.snapshot);
    if (snapshot) entry.snapshot = snapshot;
    return entry;
  }

  private sanitizeFavorite(raw: unknown): FavoriteEntry | null {
    if (!UserDataService.isRecord(raw)) return null;
    const id = UserDataService.positiveInt(raw.id);
    const mediaType = UserDataService.mediaType(raw.media_type);
    if (id === null || mediaType === null) return null;
    const entry: FavoriteEntry = {
      id,
      media_type: mediaType,
      title: typeof raw.title === 'string' ? raw.title : '',
      poster_path: typeof raw.poster_path === 'string' && raw.poster_path ? raw.poster_path : null,
    };
    if (typeof raw.backdrop_path === 'string' && raw.backdrop_path) {
      entry.backdrop_path = raw.backdrop_path;
    }
    return entry;
  }

  /** Validates every settings field individually; unknown / invalid fields are dropped. */
  private sanitizeSettings(raw: Record<string, unknown>): Partial<SettingsRecord> {
    const out: Partial<SettingsRecord> = {};
    const own = (k: string): unknown => (Object.prototype.hasOwnProperty.call(raw, k) ? raw[k] : undefined);
    const theme = own('theme');
    if (theme === 'system' || theme === 'light' || theme === 'dark') out.theme = theme;
    const language = own('language');
    if (typeof language === 'string' && language) out.language = language;
    const region = own('region');
    if (typeof region === 'string' && region) out.region = region;
    const displayName = own('displayName');
    if (typeof displayName === 'string') out.displayName = displayName.slice(0, 50);
    if (typeof own('includeAdult') === 'boolean') out.includeAdult = own('includeAdult') as boolean;
    if (typeof own('fadeWatched') === 'boolean') out.fadeWatched = own('fadeWatched') as boolean;
    if (typeof own('autoCheckUpdates') === 'boolean') out.autoCheckUpdates = own('autoCheckUpdates') as boolean;
    if (typeof own('hapticsEnabled') === 'boolean') out.hapticsEnabled = own('hapticsEnabled') as boolean;
    const tab = own('defaultMediaTab');
    if (tab === 'movies' || tab === 'tv') out.defaultMediaTab = tab;
    const color = own('primaryColor');
    if (color === 'green' || color === 'red') out.primaryColor = color;
    if (Array.isArray(own('excludeLanguages'))) {
      out.excludeLanguages = UserDataService.stringArray(own('excludeLanguages'));
    }
    const cover = own('customCover');
    if (cover === null) {
      out.customCover = null;
    } else if (UserDataService.isRecord(cover)) {
      const cid = UserDataService.positiveInt(cover.id);
      const cType = UserDataService.mediaType(cover.mediaType);
      if (cid !== null && cType !== null && typeof cover.backdropPath === 'string') {
        out.customCover = {
          mediaType: cType,
          id: cid,
          backdropPath: cover.backdropPath,
          ...(typeof cover.title === 'string' ? { title: cover.title } : {}),
        };
      }
    }
    const episodes = own('episodeWatched');
    if (UserDataService.isRecord(episodes)) {
      const clean: Record<string, boolean> = {};
      Object.keys(episodes).forEach((k) => {
        if (UserDataService.isSafeKey(k) && /^\d+-\d+-\d+$/.test(k) && episodes[k] === true) {
          clean[k] = true;
        }
      });
      out.episodeWatched = clean;
    }
    return out;
  }

  /**
   * Returns a snapshot containing only well-formed fields (arrays must be arrays of
   * objects, numbers finite, strings strings), or undefined when `raw` isn't an object.
   * Used for imported data and defensively when computing stats.
   */
  static cleanSnapshot(raw: unknown): MediaMetadataSnapshot | undefined {
    if (!UserDataService.isRecord(raw)) return undefined;
    const out: MediaMetadataSnapshot = {};
    const own = (k: string): unknown => (Object.prototype.hasOwnProperty.call(raw, k) ? raw[k] : undefined);
    const num = UserDataService.finiteNumber;
    const setNum = (k: 'runtimeMinutes' | 'releaseYear' | 'tmdbVoteAverage' | 'tmdbVoteCount' | 'tmdbPopularity' | 'numberOfEpisodes' | 'numberOfSeasons') => {
      const n = num(own(k));
      if (n !== undefined) out[k] = n;
    };
    setNum('runtimeMinutes');
    setNum('releaseYear');
    setNum('tmdbVoteAverage');
    setNum('tmdbVoteCount');
    setNum('tmdbPopularity');
    setNum('numberOfEpisodes');
    setNum('numberOfSeasons');
    if (typeof own('releaseDate') === 'string') out.releaseDate = own('releaseDate') as string;
    if (typeof own('originalLanguage') === 'string') out.originalLanguage = own('originalLanguage') as string;
    (['posterPath', 'backdropPath'] as const).forEach((k) => {
      const v = own(k);
      if (typeof v === 'string' || v === null) out[k] = v as string | null;
    });
    const countries = own('productionCountries');
    if (Array.isArray(countries) && countries.every((c) => typeof c === 'string')) {
      out.productionCountries = countries as string[];
    }
    const runtimes = own('episodeRuntimes');
    if (Array.isArray(runtimes) && runtimes.every((r) => typeof r === 'number' && Number.isFinite(r))) {
      out.episodeRuntimes = runtimes as number[];
    }
    const objectArray = (v: unknown): Array<Record<string, unknown>> | null =>
      Array.isArray(v) && v.every((x) => UserDataService.isRecord(x)) ? (v as Array<Record<string, unknown>>) : null;
    const genres = objectArray(own('genres'));
    if (genres) {
      out.genres = genres
        .filter((g) => typeof g.name === 'string' && num(g.id) !== undefined)
        .map((g) => ({ id: g.id as number, name: g.name as string }));
    }
    (['directors', 'topCast'] as const).forEach((k) => {
      const people = objectArray(own(k));
      if (!people) return;
      out[k] = people
        .filter((p) => typeof p.name === 'string')
        .map((p) => {
          const person: { id: number; name: string; profilePath?: string | null; gender?: number } = {
            id: num(p.id) ?? 0,
            name: p.name as string,
          };
          if (typeof p.profilePath === 'string' || p.profilePath === null) {
            person.profilePath = p.profilePath as string | null;
          }
          if (num(p.gender) !== undefined) person.gender = p.gender as number;
          return person;
        });
    });
    const companies = objectArray(own('productionCompanies'));
    if (companies) {
      out.productionCompanies = companies
        .filter((c) => typeof c.name === 'string')
        .map((c) => ({
          id: num(c.id) ?? 0,
          name: c.name as string,
          ...(typeof c.country === 'string' ? { country: c.country } : {}),
        }));
    }
    const collection = own('belongsToCollection');
    if (collection === null) {
      out.belongsToCollection = null;
    } else if (UserDataService.isRecord(collection) && typeof collection.name === 'string') {
      out.belongsToCollection = {
        id: num(collection.id) ?? 0,
        name: collection.name,
        ...(typeof collection.posterPath === 'string' || collection.posterPath === null
          ? { posterPath: collection.posterPath as string | null }
          : {}),
      };
    }
    return out;
  }

  // ── Clearing data ────────────────────────────────────────────────────────

  /**
   * Wipes everything the app stores: every `mva_*` key, every TMDB response cache
   * (`tmdb_cache_v*`), the Letterboxd import keys and the session-storage import
   * safety snapshot. The in-memory cache is invalidated.
   */
  clearAllData(): void {
    const keys: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('mva_') || key.startsWith(this.TMDB_CACHE_PREFIX))) {
          keys.push(key);
        }
      }
    } catch {
      // ignore
    }
    [this.LETTERBOXD_BACKUP_KEY, this.LETTERBOXD_SESSION_KEY, this.LETTERBOXD_MATCH_CACHE_KEY].forEach((k) => {
      if (!keys.includes(k)) keys.push(k);
    });
    keys.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
    try {
      sessionStorage.removeItem(this.BACKUP_KEY);
    } catch {
      // ignore
    }
    this.inMemoryCache.clear();
  }

  /**
   * Clears the watch log: all watched entries, backfill status, TV episode progress
   * and the Letterboxd import backup (so its Undo can't bring entries back).
   * Watchlist, favorites, lists, profile and the other settings are kept.
   */
  clearWatchLog(): void {
    try {
      localStorage.removeItem(this.WATCHED_KEY);
      localStorage.removeItem(this.BACKFILL_STATUS_KEY);
      localStorage.removeItem(this.LETTERBOXD_BACKUP_KEY);
    } catch {
      // ignore
    }
    const stored = this.readJson<SettingsRecord | null>(this.SETTINGS_KEY, null);
    if (stored && stored.episodeWatched !== undefined) {
      const { episodeWatched: _episodes, ...rest } = stored;
      this.writeJson(this.SETTINGS_KEY, rest);
    }
    this.inMemoryCache.delete(this.WATCHED_KEY);
    this.inMemoryCache.delete(this.BACKFILL_STATUS_KEY);
  }

  saveBackupSnapshot(): void {
    const snapshot = {
      profile: localStorage.getItem(this.PROFILE_KEY),
      watched: localStorage.getItem(this.WATCHED_KEY),
      watchlist: localStorage.getItem(this.WATCHLIST_KEY),
      favorites: localStorage.getItem(this.FAVORITES_KEY),
      lists: localStorage.getItem(this.LISTS_KEY),
      settings: localStorage.getItem(this.SETTINGS_KEY),
      schema: localStorage.getItem(this.SCHEMA_VERSION_KEY),
    };
    try {
      sessionStorage.setItem(this.BACKUP_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore session storage fallback
    }
  }

  restoreBackupSnapshot(): boolean {
    const raw = sessionStorage.getItem(this.BACKUP_KEY);
    if (!raw) return false;
    try {
      const snapshot = JSON.parse(raw);
      if (snapshot.profile) localStorage.setItem(this.PROFILE_KEY, snapshot.profile);
      if (snapshot.watched) localStorage.setItem(this.WATCHED_KEY, snapshot.watched);
      if (snapshot.watchlist) localStorage.setItem(this.WATCHLIST_KEY, snapshot.watchlist);
      if (snapshot.favorites) localStorage.setItem(this.FAVORITES_KEY, snapshot.favorites);
      if (snapshot.lists) localStorage.setItem(this.LISTS_KEY, snapshot.lists);
      if (snapshot.settings) localStorage.setItem(this.SETTINGS_KEY, snapshot.settings);
      if (snapshot.schema) localStorage.setItem(this.SCHEMA_VERSION_KEY, snapshot.schema);
      return true;
    } catch {
      return false;
    }
  }

  // ── Internal Helpers & Storage Guard ─────────────────────────────────────

  private buildDefaultProfile(): UserProfile {
    return {
      displayName: 'Movie Fan',
      bio: '',
      avatarBase64: null,
      coverBase64: null,
      joinedAt: new Date().toISOString(),
    };
  }

  private buildDefaultSettings(): SettingsRecord {
    return {
      theme: 'system',
      language: 'en-US',
      region: 'US',
      includeAdult: false,
      displayName: 'Movie Fan',
      excludeLanguages: [],
      fadeWatched: false,
      defaultMediaTab: 'movies',
      primaryColor: 'green',
      tmdbApiKey: '',
      autoCheckUpdates: true,
    };
  }

  private getSettingsRecord(): SettingsRecord {
    const stored = this.readJson<SettingsRecord | null>(
      this.SETTINGS_KEY,
      null,
    );
    if (!stored) {
      const fresh = this.buildDefaultSettings();
      this.writeJson(this.SETTINGS_KEY, fresh);
      return fresh;
    }
    const merged = { ...this.buildDefaultSettings(), ...stored };
    if (merged.episodeWatched !== undefined && !UserDataService.isRecord(merged.episodeWatched)) {
      delete merged.episodeWatched;
    }
    if (stored.autoCheckUpdates === undefined) {
      merged.autoCheckUpdates = true;
    }
    if (!stored.displayName && stored.displayName !== '') {
      merged.displayName = 'Movie Fan';
    }
    return merged;
  }

  private stripSettings(settings: SettingsRecord): AppSettings {
    const { episodeWatched: _episodeWatched, ...clean } = settings;
    return clean;
  }

  private buildWatchedByMonth(
    watched: WatchedEntry[],
    selectedYear?: number,
  ): { month: string; count: number }[] {
    const result: { month: string; count: number }[] = [];
    if (selectedYear && !isNaN(selectedYear)) {
      for (let m = 1; m <= 12; m++) {
        const key = `${selectedYear}-${String(m).padStart(2, '0')}`;
        result.push({ month: key, count: 0 });
      }
    } else {
      const now = new Date();
      for (let i = 11; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = this.monthKey(d);
        result.push({ month: key, count: 0 });
      }
    }
    const monthMap = new Map(result.map((m) => [m.month, m]));
    watched.forEach((entry) => {
      if (!entry.watchedAt || entry.dateUnknown || entry.approximateDate) {
        return;
      }
      const parts = CalendarDate.parse(entry.watchedAt);
      if (!parts) {
        return;
      }
      const key = `${parts.year}-${String(parts.month).padStart(2, '0')}`;
      const target = monthMap.get(key);
      if (target) {
        target.count += 1;
      }
    });
    return result;
  }

  private monthKey(d: Date): string {
    const year = d.getFullYear();
    const month = `${d.getMonth() + 1}`.padStart(2, '0');
    return `${year}-${month}`;
  }

  /** Ratings <= 0 (Letterboxd uses 0 for "unrated"), NaN and non-numbers mean "no rating". */
  normalizeRating(value: number | null | undefined): number | null {
    if (typeof value !== 'number' || isNaN(value) || value <= 0) {
      return null;
    }
    const rounded = Math.round(value * 2) / 2;
    if (rounded < 0.5) {
      return 0.5;
    }
    if (rounded > 5) {
      return 5;
    }
    return rounded;
  }

  /**
   * Reads and parses a JSON value. Returns `fallback` when the key is missing, the
   * JSON is invalid, or it parses to null / the wrong kind (array vs object vs the
   * fallback's primitive type). NOTE: the returned object IS the cache entry; do not
   * mutate it, use readMutable() for read-modify-write.
   */
  readJson<T>(key: string, fallback: T): T {
    if (this.inMemoryCache.has(key)) {
      return this.inMemoryCache.get(key) as T;
    }
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      if (!this.sameKind(parsed, fallback)) {
        return fallback;
      }
      this.inMemoryCache.set(key, parsed);
      return parsed as T;
    } catch {
      return fallback;
    }
  }

  /** Like readJson, but returns a deep copy that is safe to mutate before writeJson. */
  private readMutable<T>(key: string, fallback: T): T {
    const value = this.readJson<T>(key, fallback);
    if (value === fallback || value === null || typeof value !== 'object') {
      return value;
    }
    return JSON.parse(JSON.stringify(value)) as T;
  }

  private sameKind(parsed: unknown, fallback: unknown): boolean {
    if (parsed === null || parsed === undefined) {
      return false;
    }
    if (fallback === null || fallback === undefined) {
      return typeof parsed === 'object' && !Array.isArray(parsed);
    }
    if (Array.isArray(fallback)) {
      return Array.isArray(parsed);
    }
    if (typeof fallback === 'object') {
      return typeof parsed === 'object' && !Array.isArray(parsed);
    }
    return typeof parsed === typeof fallback;
  }

  /**
   * Writes JSON to localStorage. On a quota error the TMDB response cache
   * (`tmdb_cache_v*`) is purged and the write retried once. The in-memory cache is
   * only updated on success; on final failure the key is invalidated (reads reflect
   * storage), `lastWriteFailed$` emits and false is returned.
   */
  writeJson<T>(key: string, value: T): boolean {
    let serialized: string;
    try {
      serialized = JSON.stringify(value);
    } catch {
      this.inMemoryCache.delete(key);
      this.writeFailedSubject.next();
      return false;
    }
    try {
      localStorage.setItem(key, serialized);
      this.inMemoryCache.set(key, value);
      return true;
    } catch {
      this.purgeTmdbCache();
      try {
        localStorage.setItem(key, serialized);
        this.inMemoryCache.set(key, value);
        return true;
      } catch {
        this.inMemoryCache.delete(key);
        this.writeFailedSubject.next();
        return false;
      }
    }
  }

  private purgeTmdbCache(): void {
    const toRemove: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.TMDB_CACHE_PREFIX)) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
  }

  public purgeVolatileCache(): void {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith(this.TMDB_CACHE_PREFIX) ||
          key.startsWith('mva_recent_lists') ||
          key === 'mva_import_session' ||
          key === 'mva_import_match_cache')
      ) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  }

  public estimateRemainingQuota(): number {
    try {
      let totalUsage = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key !== 'mva_import_session') {
          const val = localStorage.getItem(key) || '';
          totalUsage += (key.length + val.length) * 2;
        }
      }
      const standardQuota = 10 * 1024 * 1024; // 10 MB (standard browser quota)
      return Math.max(0, standardQuota - totalUsage);
    } catch {
      return 10 * 1024 * 1024;
    }
  }

  private migrateToSchemaV2(): void {
    const currentVersion = Number(localStorage.getItem(this.SCHEMA_VERSION_KEY) || '1');
    if (currentVersion >= 2) {
      return;
    }

    const rawWatched = this.readJson<Record<string, any>>(this.WATCHED_KEY, {});
    const upgradedWatched: Record<string, WatchedEntry> = {};

    Object.keys(rawWatched).forEach((key) => {
      const item = rawWatched[key];
      if (!item || typeof item !== 'object' || typeof item.id !== 'number') return;
      const entryId = item.entryId || crypto.randomUUID();
      upgradedWatched[entryId] = {
        entryId,
        id: item.id,
        media_type: item.media_type || 'movie',
        title: item.title || '',
        poster_path: item.poster_path ?? null,
        watchedAt: item.watchedAt ?? null,
        dateUnknown: item.dateUnknown ?? !item.watchedAt,
        approximateDate: item.approximateDate ?? false,
        rewatch: Boolean(item.rewatch),
        rating: this.normalizeRating(item.rating),
        review: item.review || '',
        tags: Array.isArray(item.tags) ? item.tags : [],
        liked: Boolean(item.liked),
        sourceKey: item.sourceKey,
        release_date: item.release_date,
        first_air_date: item.first_air_date,
        snapshot: item.snapshot,
      };
    });

    if (this.writeJson(this.WATCHED_KEY, upgradedWatched)) {
      this.setSchemaVersion(2);
    }
  }

  private migrateToSchemaV3(): void {
    const currentVersion = Number(localStorage.getItem(this.SCHEMA_VERSION_KEY) || '1');
    if (currentVersion >= 3) {
      return;
    }

    const rawWatched = this.readMutable<Record<string, any>>(this.WATCHED_KEY, {});
    let modified = false;

    Object.keys(rawWatched).forEach((key) => {
      const item = rawWatched[key];
      if (!item || typeof item !== 'object' || typeof item.id !== 'number') return;

      if (item.watchedAt && typeof item.watchedAt === 'string') {
        const calendarDate = CalendarDate.toDateString(item.watchedAt);
        if (calendarDate !== item.watchedAt) {
          item.watchedAt = calendarDate;
          modified = true;
        }
      }

      if (item.sourceKey && item.importerCreated === undefined) {
        item.importerCreated = true;
        item.userEdited = false;
        modified = true;
      }

      if (!item.watchedAt && item.dateUnknown !== true) {
        item.dateUnknown = true;
        modified = true;
      }
    });

    if (modified && !this.writeJson(this.WATCHED_KEY, rawWatched)) {
      return;
    }
    this.setSchemaVersion(3);
  }

  private migrateToSchemaV4(): void {
    const currentVersion = Number(localStorage.getItem(this.SCHEMA_VERSION_KEY) || '1');
    if (currentVersion >= 4) {
      return;
    }

    const rawWatchlist = this.readMutable<Record<string, any>>(this.WATCHLIST_KEY, {});
    let modified = false;

    Object.keys(rawWatchlist).forEach((key) => {
      const item = rawWatchlist[key];
      if (!item || typeof item !== 'object') return;
      if (!item.addedAt || typeof item.addedAt !== 'string') {
        item.addedAt = new Date().toISOString();
        modified = true;
      }
    });

    if (modified && !this.writeJson(this.WATCHLIST_KEY, rawWatchlist)) {
      return;
    }
    this.setSchemaVersion(4);
  }

  private migrateToSchemaV5(): void {
    const currentVersion = Number(localStorage.getItem(this.SCHEMA_VERSION_KEY) || '1');
    if (currentVersion >= 5) {
      return;
    }

    // 1. Harvest cast genders & profile photos from any tmdb_cache_v2 entries in localStorage
    const personGenders = new Map<string | number, number>();
    const personProfiles = new Map<string | number, string>();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.TMDB_CACHE_PREFIX)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            const data = parsed?.data || {};
            const cast = data.credits?.cast || data.aggregate_credits?.cast || [];
            const crew = data.credits?.crew || data.aggregate_credits?.crew || [];
            const allMembers = [...(Array.isArray(cast) ? cast : []), ...(Array.isArray(crew) ? crew : [])];
            if (Array.isArray(allMembers)) {
              for (const c of allMembers) {
                if (c && typeof c.gender === 'number' && (c.gender === 1 || c.gender === 2 || c.gender === 3)) {
                  if (c.id) personGenders.set(c.id, c.gender);
                  if (c.name) personGenders.set(c.name, c.gender);
                }
                if (c && c.profile_path) {
                  if (c.id) personProfiles.set(c.id, c.profile_path);
                  if (c.name) personProfiles.set(c.name, c.profile_path);
                }
              }
            }
          }
        }
      }
    } catch {
      // ignore storage access errors
    }

    if (personProfiles.size > 0) {
      const photos = this.readJson<Record<string, string>>(this.PERSON_PHOTOS_KEY, {});
      personProfiles.forEach((path, idOrName) => {
        if (!photos[String(idOrName)]) {
          photos[String(idOrName)] = path;
        }
      });
      if (!this.writeJson(this.PERSON_PHOTOS_KEY, photos)) {
        return;
      }
    }

    // 2. Patch directors and topCast in watched entries
    const rawWatched = this.readMutable<Record<string, any>>(this.WATCHED_KEY, {});
    let modified = false;
    const backfillStatus = this.readMutable<Record<string, BackfillItemStatus>>(this.BACKFILL_STATUS_KEY, {});
    let statusModified = false;

    Object.values(rawWatched).forEach((entry) => {
      if (entry && typeof entry === 'object' && entry.snapshot && Array.isArray(entry.snapshot.directors)) {
        entry.snapshot.directors.forEach((d: any) => {
          if (d && typeof d === 'object' && !d.profilePath) {
            const p = personProfiles.get(d.id) ?? personProfiles.get(d.name);
            if (p) {
              d.profilePath = p;
              modified = true;
            }
          }
        });
      }

      if (entry && entry.snapshot && Array.isArray(entry.snapshot.topCast)) {
        let entryLacksGender = true;
        entry.snapshot.topCast.forEach((castMember: any) => {
          if (!castMember || typeof castMember !== 'object') return;
          if (!castMember.profilePath) {
            const p = personProfiles.get(castMember.id) ?? personProfiles.get(castMember.name);
            if (p) {
              castMember.profilePath = p;
              modified = true;
            }
          }
          if (typeof castMember.gender === 'number' && castMember.gender > 0) {
            entryLacksGender = false;
          } else {
            const foundGender = personGenders.get(castMember.id) ?? personGenders.get(castMember.name);
            if (foundGender) {
              castMember.gender = foundGender;
              modified = true;
              entryLacksGender = false;
            }
          }
        });

        // If after cache matching it still lacks gender, allow backfill to enrich it
        if (entryLacksGender && entry.id && entry.media_type) {
          const key = `${entry.media_type}:${entry.id}`;
          if (backfillStatus[key]?.status === 'done') {
            delete backfillStatus[key];
            statusModified = true;
          }
        }
      }
    });

    if (modified && !this.writeJson(this.WATCHED_KEY, rawWatched)) {
      return;
    }
    if (statusModified && !this.writeJson(this.BACKFILL_STATUS_KEY, backfillStatus)) {
      return;
    }
    this.setSchemaVersion(5);
  }

  private migrateFromLegacy(): void {
    const hasMvaData =
      localStorage.getItem(this.PROFILE_KEY) ||
      localStorage.getItem(this.WATCHED_KEY) ||
      localStorage.getItem(this.WATCHLIST_KEY) ||
      localStorage.getItem(this.FAVORITES_KEY) ||
      localStorage.getItem(this.LISTS_KEY) ||
      localStorage.getItem(this.SETTINGS_KEY);
    if (hasMvaData) {
      return;
    }

    const watchedMovies = this.readJson<any[]>('watchedMovies', []);
    const watchedTv = this.readJson<any[]>('watchedTv', []);
    const favoriteMovies = this.readJson<any[]>('favoriteMovies', []);
    const favoriteTv = this.readJson<any[]>('favoriteTv', []);
    const watchlist = this.readJson<any[]>('watchlist', []);
    const ratings = this.readJson<Record<string, LegacyUserRating>>('ratings', {});
    const reviews = this.readJson<Record<string, LegacyUserReview>>('reviews', {});
    const customLists = this.readJson<any[]>('customLists', []);
    const legacySettings = this.readJson<any>('appSettings', null);
    const watchedEpisodes = this.readJson<Record<string, boolean>>('watchedEpisodes', {});

    const favoriteSet = new Set<string>([
      ...favoriteMovies.map((m) => `movie:${m.id}`),
      ...favoriteTv.map((t) => `tv:${t.id}`),
    ]);

    const itemIndex = new Map<string, any>();
    [...watchedMovies, ...watchedTv, ...watchlist, ...favoriteMovies, ...favoriteTv].forEach((item) => {
      const mt = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      itemIndex.set(`${mt}:${item.id}`, item);
    });

    const watched: Record<string, WatchedEntry> = {};
    const applyEntry = (item: any, mediaType: 'movie' | 'tv') => {
      if (!item) {
        return;
      }
      const ratingKey = `${mediaType}-${item.id}`;
      const legacyRating = ratings[ratingKey];
      const legacyReview = reviews[ratingKey];
      const watchedAt = item.date_added || legacyReview?.date || legacyRating?.date || new Date().toISOString();
      const rating = legacyRating?.rating ?? legacyReview?.rating ?? null;
      const entryId = crypto.randomUUID();
      watched[entryId] = {
        entryId,
        id: item.id,
        media_type: mediaType,
        title: item.title || item.name || '',
        poster_path: item.poster_path || null,
        watchedAt,
        dateUnknown: false,
        rewatch: false,
        rating: this.normalizeRating(rating),
        review: legacyReview?.text || '',
        tags: [],
        liked: favoriteSet.has(`${mediaType}:${item.id}`),
        release_date: item.release_date,
        first_air_date: item.first_air_date,
      };
    };

    watchedMovies.forEach((m) => applyEntry(m, 'movie'));
    watchedTv.forEach((t) => applyEntry(t, 'tv'));

    Object.keys(ratings).forEach((key) => {
      const [mediaType, idStr] = key.split('-');
      if (!mediaType || !idStr) {
        return;
      }
      const numId = Number(idStr);
      const exists = Object.values(watched).some((w) => w.media_type === mediaType && w.id === numId);
      if (exists) {
        return;
      }
      const item = itemIndex.get(`${mediaType}:${idStr}`);
      if (!item) {
        return;
      }
      applyEntry(item, mediaType as 'movie' | 'tv');
    });

    const watchlistRecord: Record<string, WatchlistEntry> = {};
    watchlist.forEach((item) => {
      const mediaType = (item.media_type || (item.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
      const key = `${mediaType}:${item.id}`;
      watchlistRecord[key] = {
        id: item.id,
        media_type: mediaType,
        title: item.title || item.name || '',
        poster_path: item.poster_path || null,
        addedAt: item.date_added || new Date().toISOString(),
        release_date: item.release_date,
        first_air_date: item.first_air_date,
      };
    });

    const favorites: FavoriteEntry[] = [
      ...favoriteMovies.map((m) => ({
        id: m.id,
        media_type: 'movie' as const,
        title: m.title || m.name || '',
        poster_path: m.poster_path || null,
      })),
      ...favoriteTv.map((t) => ({
        id: t.id,
        media_type: 'tv' as const,
        title: t.title || t.name || '',
        poster_path: t.poster_path || null,
      })),
    ].slice(0, 4);

    const listsRecord: Record<string, UserList> = {};
    customLists.forEach((list) => {
      const listId = list.id || crypto.randomUUID();
      const items: WatchlistEntry[] = (list.items || []).map((item: any) => {
        const mediaType = (item.media_type || (item.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
        return {
          id: item.id,
          media_type: mediaType,
          title: item.title || item.name || '',
          poster_path: item.poster_path || null,
          addedAt: item.date_added || list.createdAt || new Date().toISOString(),
          release_date: item.release_date,
          first_air_date: item.first_air_date,
        };
      });
      listsRecord[listId] = {
        id: listId,
        name: list.name || 'Untitled List',
        description: list.description || '',
        createdAt: list.createdAt || new Date().toISOString(),
        items,
      };
    });

    const settings: SettingsRecord = {
      ...this.buildDefaultSettings(),
      ...(legacySettings || {}),
      fadeWatched: false,
      defaultMediaTab: (legacySettings?.defaultMediaTab as 'movies' | 'tv') || 'movies',
      episodeWatched: Object.keys(watchedEpisodes).length ? watchedEpisodes : undefined,
    };

    const profile: UserProfile = {
      displayName: settings.displayName || 'Movie Fan',
      bio: '',
      avatarBase64: null,
      coverBase64: null,
      joinedAt: new Date().toISOString(),
    };

    // Only delete the legacy keys when every new key was written successfully.
    const allWritten = [
      this.writeJson(this.PROFILE_KEY, profile),
      this.writeJson(this.WATCHED_KEY, watched),
      this.writeJson(this.WATCHLIST_KEY, watchlistRecord),
      this.writeJson(this.FAVORITES_KEY, favorites),
      this.writeJson(this.LISTS_KEY, listsRecord),
      this.writeJson(this.SETTINGS_KEY, settings),
    ].every(Boolean);
    if (!allWritten) {
      return;
    }

    [
      'watchedMovies',
      'watchedTv',
      'favoriteMovies',
      'favoriteTv',
      'watchlist',
      'ratings',
      'reviews',
      'customLists',
      'activity',
      'watchedEpisodes',
      'appSettings',
    ].forEach((key) => localStorage.removeItem(key));
  }
}
