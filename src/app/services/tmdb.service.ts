import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, of, retry, tap, throwError, timeout, timer } from 'rxjs';
import { environment } from 'src/environments/environment';
import { isTransientTmdbError } from './tmdb-error';
import { UserDataService } from './user-data.service';

export interface DiscoverParams {
  sort_by?: string;
  with_genres?: string;
  primary_release_year?: number;
  first_air_date_year?: number;
  'primary_release_date.gte'?: string;
  'primary_release_date.lte'?: string;
  'vote_average.gte'?: number;
  'vote_average.lte'?: number;
  'vote_count.gte'?: number;
  with_original_language?: string;
  page?: number;
}

@Injectable({ providedIn: 'root' })
export class TmdbService {
  private readonly base = environment.tmdbBaseUrl;
  private readonly cachePrefix = 'tmdb_cache_v3:';
  private readonly legacyCachePrefix = 'tmdb_cache_v2:';
  private readonly requestTimeoutMs = 15000;
  private readonly retryDelaysMs = [1000, 3000];
  private readonly maxRetryAfterMs = 10000;
  private readonly maxCacheBytes = 2 * 1024 * 1024;
  private readonly cacheIndex = new Map<string, { timestamp: number; size: number }>();
  private readonly cacheTTL = 1000 * 60 * 60 * 24 * 7;
  private readonly maxCacheEntries = 250;

  private get key(): string {
    const custom = this.userData.getSettings().tmdbApiKey?.trim();
    return custom || environment.tmdbApiKey;
  }

  public getApiKey(): string {
    return this.key;
  }

  constructor(
    private http: HttpClient,
    private userData: UserDataService,
  ) {
    this.initCache();
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  private params(extra: Record<string, any> = {}): HttpParams {
    const s = this.userData.getSettings();
    let p = new HttpParams()
      .set('api_key', this.key)
      .set('language', s.language)
      .set('include_adult', String(s.includeAdult));
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        p = p.set(k, String(v));
      }
    });
    return p;
  }

  private get<T>(path: string, extra: Record<string, any> = {}): Observable<T> {
    const params = this.params(extra);
    const cacheKey = this.cacheKey(path, params);
    const cached = this.readCache<T>(cacheKey);

    // Offline with any cached copy (even an expired one): serve it, skip the network.
    if (cached !== null && typeof navigator !== 'undefined' && !navigator.onLine) {
      return of(cached.data);
    }

    return this.http.get<T>(`${this.base}${path}`, { params }).pipe(
      timeout(this.requestTimeoutMs),
      retry({
        count: this.retryDelaysMs.length,
        delay: (err, retryCount) => {
          if (!isTransientTmdbError(err)) {
            return throwError(() => err);
          }
          return timer(this.retryDelay(err, retryCount));
        },
      }),
      map((res) => this.applyBlockedLanguageFilter(res)),
      tap((res) => this.writeCache(cacheKey, res)),
      catchError((err) => {
        // Expired entries are "not fresh", not useless: better than an error screen.
        if (cached !== null) {
          return of(cached.data);
        }
        return throwError(() => err);
      }),
    );
  }

  private retryDelay(err: unknown, retryCount: number): number {
    if (err instanceof HttpErrorResponse && err.status === 429) {
      const seconds = Number.parseFloat(err.headers?.get('Retry-After') ?? '');
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxRetryAfterMs);
      }
    }
    return this.retryDelaysMs[Math.min(retryCount, this.retryDelaysMs.length) - 1];
  }

  /** Cache key from path + params, never the API key. */
  private cacheKey(path: string, params: HttpParams): string {
    const entries = params
      .keys()
      .filter((k) => k !== 'api_key')
      .sort()
      .map((k) => `${k}=${params.getAll(k)?.join(',') || ''}`)
      .join('&');
    return `${this.cachePrefix}${path}?${entries}`;
  }

  /** One-time startup work: drop the old key-bearing cache and index the current one. */
  private initCache(): void {
    try {
      const stale: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) {
          continue;
        }
        if (key.startsWith(this.legacyCachePrefix)) {
          stale.push(key);
        } else if (key.startsWith(this.cachePrefix)) {
          const raw = localStorage.getItem(key);
          const ts = raw ? this.parseTimestamp(raw) : null;
          if (raw && ts !== null) {
            this.cacheIndex.set(key, { timestamp: ts, size: raw.length });
          } else {
            stale.push(key);
          }
        }
      }
      stale.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Storage unavailable: run without a cache.
    }
  }

  private parseTimestamp(raw: string): number | null {
    try {
      const parsed = JSON.parse(raw) as { timestamp?: unknown };
      return typeof parsed?.timestamp === 'number' ? parsed.timestamp : null;
    } catch {
      return null;
    }
  }

  /** Returns the entry whatever its age; the caller decides what to do with stale data. */
  private readCache<T>(key: string): { data: T; timestamp: number; fresh: boolean } | null {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        this.cacheIndex.delete(key);
        return null;
      }
      const parsed = JSON.parse(raw) as { timestamp: number; data: T };
      if (!parsed || typeof parsed.timestamp !== 'number') {
        return null;
      }
      return {
        data: parsed.data,
        timestamp: parsed.timestamp,
        fresh: Date.now() - parsed.timestamp <= this.cacheTTL,
      };
    } catch {
      return null;
    }
  }

  private writeCache<T>(key: string, data: T): void {
    try {
      const timestamp = Date.now();
      const raw = JSON.stringify({ timestamp, data });
      if (raw.length > this.maxCacheBytes) {
        return;
      }
      try {
        localStorage.setItem(key, raw);
      } catch {
        // Quota hit: free the oldest cache entries, then try once more.
        this.evictOldest(Math.max(1, Math.ceil(this.cacheIndex.size / 4)));
        localStorage.setItem(key, raw);
      }
      this.cacheIndex.set(key, { timestamp, size: raw.length });
      this.pruneCache();
    } catch {
      // Never let a cache write failure reach the request.
    }
  }

  private evictOldest(count: number): void {
    const oldest = [...this.cacheIndex.entries()]
      .sort((a, b) => a[1].timestamp - b[1].timestamp)
      .slice(0, count);
    for (const [k] of oldest) {
      this.cacheIndex.delete(k);
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    }
  }

  private pruneCache(): void {
    let total = 0;
    this.cacheIndex.forEach((e) => (total += e.size));
    if (this.cacheIndex.size <= this.maxCacheEntries && total <= this.maxCacheBytes) {
      return;
    }
    const oldest = [...this.cacheIndex.entries()].sort((a, b) => a[1].timestamp - b[1].timestamp);
    let count = oldest.length;
    for (const [k, e] of oldest) {
      if (count <= this.maxCacheEntries && total <= this.maxCacheBytes) {
        break;
      }
      this.cacheIndex.delete(k);
      total -= e.size;
      count -= 1;
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    }
  }

  private applyBlockedLanguageFilter<T>(payload: T): T {
    if (!payload || typeof payload !== 'object') {
      return payload;
    }
    const blocked = this.userData.getSettings().excludeLanguages || [];
    if (!blocked.length) {
      return payload;
    }

    const lowerBlocked = new Set(blocked.map((code) => code.toLowerCase()));
    const asRecord = payload as Record<string, any>;
    if (!Array.isArray(asRecord.results)) {
      return payload;
    }

    const nextResults = asRecord.results.filter((item: any) => {
      const lang = (item?.original_language || '').toLowerCase();
      return !lang || !lowerBlocked.has(lang);
    });

    return {
      ...(payload as any),
      results: nextResults,
    } as T;
  }

  // ── Trending ───────────────────────────────────────────────────────────────

  getTrendingAll(
    timeWindow: 'day' | 'week' = 'day',
    page = 1,
  ): Observable<any> {
    return this.get(`/trending/all/${timeWindow}`, { page });
  }

  getTrendingMovies(
    page = 1,
    timeWindow: 'day' | 'week' = 'day',
  ): Observable<any> {
    return this.get(`/trending/movie/${timeWindow}`, { page });
  }

  getTrendingTv(page = 1, timeWindow: 'day' | 'week' = 'day'): Observable<any> {
    return this.get(`/trending/tv/${timeWindow}`, { page });
  }

  getTrendingPeople(
    page = 1,
    timeWindow: 'day' | 'week' = 'day',
  ): Observable<any> {
    return this.get(`/trending/person/${timeWindow}`, { page });
  }

  // ── Movies ─────────────────────────────────────────────────────────────────

  getPopularMovies(page = 1): Observable<any> {
    return this.get('/movie/popular', {
      page,
      region: this.userData.getSettings().region,
    });
  }

  getTopRatedMovies(page = 1): Observable<any> {
    return this.get('/movie/top_rated', {
      page,
      region: this.userData.getSettings().region,
    });
  }

  getNowPlayingMovies(page = 1): Observable<any> {
    return this.get('/movie/now_playing', {
      page,
      region: this.userData.getSettings().region,
    });
  }

  getUpcomingMovies(page = 1): Observable<any> {
    return this.get('/movie/upcoming', {
      page,
      region: this.userData.getSettings().region,
    });
  }

  getMovie(id: number | string): Observable<any> {
    return this.get(`/movie/${id}`, { append_to_response: 'release_dates,credits' });
  }

  getMovieDetails(id: number | string): Observable<any> {
    return this.getMovie(id);
  }

  getMovieCredits(id: number | string): Observable<any> {
    return this.get(`/movie/${id}/credits`);
  }

  getMovieVideos(id: number | string): Observable<any> {
    return this.get(`/movie/${id}/videos`);
  }

  getMovieImages(id: number | string): Observable<any> {
    return this.get(`/movie/${id}/images`);
  }

  getMovieSimilar(id: number | string, page = 1): Observable<any> {
    return this.get(`/movie/${id}/similar`, { page });
  }

  getMovieRecommendations(id: number | string, page = 1): Observable<any> {
    return this.get(`/movie/${id}/recommendations`, { page });
  }

  getMovieReviews(id: number | string, page = 1): Observable<any> {
    return this.get(`/movie/${id}/reviews`, { page });
  }

  getMovieCollection(collectionId: number | string): Observable<any> {
    return this.get(`/collection/${collectionId}`);
  }

  getMovieKeywords(id: number | string): Observable<any> {
    return this.get(`/movie/${id}/keywords`);
  }

  discoverMovies(extra: DiscoverParams = {}): Observable<any> {
    return this.get('/discover/movie', { ...extra });
  }

  getMovieGenres(): Observable<any> {
    return this.get('/genre/movie/list');
  }

  // ── TV ─────────────────────────────────────────────────────────────────────

  getPopularTv(page = 1): Observable<any> {
    return this.get('/tv/popular', { page });
  }

  getTopRatedTv(page = 1): Observable<any> {
    return this.get('/tv/top_rated', { page });
  }

  getAiringTodayTv(page = 1): Observable<any> {
    return this.get('/tv/airing_today', { page });
  }

  getOnAirTv(page = 1): Observable<any> {
    return this.get('/tv/on_the_air', { page });
  }

  getTvDetails(id: number | string): Observable<any> {
    return this.get(`/tv/${id}`, {
      append_to_response: 'content_ratings,credits,aggregate_credits',
    });
  }

  getTvCredits(id: number | string): Observable<any> {
    return this.get(`/tv/${id}/credits`);
  }

  getTvVideos(id: number | string): Observable<any> {
    return this.get(`/tv/${id}/videos`);
  }

  getTvImages(id: number | string): Observable<any> {
    return this.get(`/tv/${id}/images`);
  }

  getTvSimilar(id: number | string, page = 1): Observable<any> {
    return this.get(`/tv/${id}/similar`, { page });
  }

  getTvRecommendations(id: number | string, page = 1): Observable<any> {
    return this.get(`/tv/${id}/recommendations`, { page });
  }

  getTvReviews(id: number | string, page = 1): Observable<any> {
    return this.get(`/tv/${id}/reviews`, { page });
  }

  getTvSeason(
    tvId: number | string,
    seasonNumber: number | string,
  ): Observable<any> {
    return this.get(`/tv/${tvId}/season/${seasonNumber}`);
  }

  discoverTv(extra: DiscoverParams = {}): Observable<any> {
    return this.get('/discover/tv', { ...extra });
  }

  getTvGenres(): Observable<any> {
    return this.get('/genre/tv/list');
  }

  // ── People ─────────────────────────────────────────────────────────────────

  getPersonDetails(id: number | string): Observable<any> {
    return this.get(`/person/${id}`, {
      append_to_response: 'combined_credits,external_ids',
    });
  }

  getPersonCredits(id: number | string): Observable<any> {
    return this.get(`/person/${id}/combined_credits`);
  }

  getPersonImages(id: number | string): Observable<any> {
    return this.get(`/person/${id}/images`);
  }

  // ── Search ─────────────────────────────────────────────────────────────────

  searchMulti(query: string, page = 1): Observable<any> {
    return this.get('/search/multi', { query, page });
  }

  searchMovies(query: string, page = 1): Observable<any> {
    return this.get('/search/movie', { query, page });
  }

  searchTv(query: string, page = 1): Observable<any> {
    return this.get('/search/tv', { query, page });
  }

  searchPeople(query: string, page = 1): Observable<any> {
    return this.get('/search/person', { query, page });
  }
}
