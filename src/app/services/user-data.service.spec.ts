import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';
import { UserDataService } from './user-data.service';

describe('UserDataService', () => {
  let service: UserDataService;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    toastSpy = jasmine.createSpyObj('ToastService', ['showToast']);

    TestBed.configureTestingModule({
      providers: [
        UserDataService,
        { provide: ToastService, useValue: toastSpy },
      ],
    });
    service = TestBed.inject(UserDataService);
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should be created and initialize default schema v5', () => {
    expect(service).toBeTruthy();
    expect(localStorage.getItem(service.SCHEMA_VERSION_KEY)).toBe('5');
    const profile = service.getProfile();
    expect(profile.displayName).toBe('Movie Fan');
  });

  describe('Multi-entry and rewatch logging', () => {
    it('should log a first watch and then log a distinct rewatch for the same film', () => {
      const firstLog = service.logEntry({
        id: 550,
        media_type: 'movie',
        title: 'Fight Club',
        watchedAt: '2022-05-10',
        rating: 4.5,
        review: 'Great first watch',
      });

      expect(firstLog.entryId).toBeTruthy();
      expect(firstLog.rewatch).toBeFalse();
      expect(service.isWatched('movie', 550)).toBeTrue();

      // Log a rewatch for the same movie
      const rewatchLog = service.logEntry({
        id: 550,
        media_type: 'movie',
        title: 'Fight Club',
        watchedAt: '2024-01-15',
        rating: 5.0,
        review: 'Even better on rewatch',
        isNewRewatchLog: true,
      });

      expect(rewatchLog.entryId).toBeTruthy();
      expect(rewatchLog.entryId).not.toEqual(firstLog.entryId);
      expect(rewatchLog.rewatch).toBeTrue();

      const allFightClub = service.getAllWatchedEntriesFor('movie', 550);
      expect(allFightClub.length).toBe(2);
      expect(allFightClub[0].watchedAt).toBe('2024-01-15');
      expect(allFightClub[1].watchedAt).toBe('2022-05-10');

      // getWatchedEntry should return the latest entry
      const latest = service.getWatchedEntry('movie', 550);
      expect(latest?.rating).toBe(5.0);
    });

    it('should support date unknown state without fabricating dates', () => {
      const undated = service.logEntry({
        id: 680,
        media_type: 'movie',
        title: 'Pulp Fiction',
        dateUnknown: true,
        rating: 4.0,
      });

      expect(undated.watchedAt).toBeNull();
      expect(undated.dateUnknown).toBeTrue();
      expect(service.isWatched('movie', 680)).toBeTrue();
    });

    it('should remove a single log entry when entryId is supplied', () => {
      const log1 = service.logEntry({
        id: 11,
        media_type: 'movie',
        title: 'Star Wars',
        watchedAt: '2021-01-01T00:00:00Z',
      });
      const log2 = service.logEntry({
        id: 11,
        media_type: 'movie',
        title: 'Star Wars',
        watchedAt: '2023-01-01T00:00:00Z',
        isNewRewatchLog: true,
      });

      expect(service.getAllWatchedEntriesFor('movie', 11).length).toBe(2);

      service.removeWatched('movie', 11, log1.entryId);
      const remaining = service.getAllWatchedEntriesFor('movie', 11);
      expect(remaining.length).toBe(1);
      expect(remaining[0].entryId).toBe(log2.entryId);
    });
  });

  describe('Grades in stats', () => {
    const log = (id: number, rating: number | undefined, liked: boolean | undefined, watchedAt = '2024-03-01', extra: object = {}) =>
      service.logEntry({ id, media_type: 'movie', title: `M${id}`, watchedAt, rating, liked, ...extra });

    it('counts grades per title with gradeOf semantics and excludes ungraded', () => {
      log(1, 5, false); // like by rating
      log(2, 2, true); // hearted 2 stars -> like
      log(3, 3, false); // meh
      log(4, 1, false); // dislike
      log(5, undefined, false); // ungraded
      const stats = service.getStats();
      expect(stats.gradeCounts).toEqual({ like: 2, meh: 1, dislike: 1 });
      expect(stats.likedCount).toBe(2);
      expect(stats.likedPercent).toBe(50);
      expect(service.isLiked('movie', 1)).toBeTrue();
      expect(service.isLiked('movie', 2)).toBeTrue();
      expect(service.isLiked('movie', 3)).toBeFalse();
      expect(service.isLiked('movie', 5)).toBeFalse();
    });

    it('uses the latest entry of a title and returns null percent when nothing is graded', () => {
      log(7, 5, true, '2022-01-01');
      log(7, 1, false, '2023-01-01', { isNewRewatchLog: true });
      expect(service.isLiked('movie', 7)).toBeFalse();
      expect(service.getStats().gradeCounts).toEqual({ like: 0, meh: 0, dislike: 1 });
      localStorage.clear();
      expect(service.getStats().likedPercent).toBeNull();
    });

    it('applies the year filter', () => {
      log(1, 5, false, '2023-05-01');
      log(2, 1, false, '2024-05-01');
      log(3, 3, false, '2024-06-01');
      const stats = service.getStats('2024');
      expect(stats.gradeCounts).toEqual({ like: 0, meh: 1, dislike: 1 });
      expect(stats.likedCount).toBe(0);
      expect(stats.likedPercent).toBe(0);
    });
  });

  describe('Watchlist and Favorites', () => {
    it('should add and remove items from watchlist', () => {
      service.addToWatchlist({
        id: 100,
        media_type: 'movie',
        title: 'Inception',
        poster_path: '/poster.jpg',
      });

      expect(service.isOnWatchlist('movie', 100)).toBeTrue();
      expect(service.getWatchlist().length).toBe(1);

      service.removeFromWatchlist('movie', 100);
      expect(service.isOnWatchlist('movie', 100)).toBeFalse();
    });

    it('should limit favorites to 4 items', () => {
      for (let i = 1; i <= 4; i++) {
        service.addFavorite({
          id: i,
          media_type: 'movie',
          title: `Movie ${i}`,
          poster_path: null,
        });
      }
      expect(service.getFavorites().length).toBe(4);

      // Attempt 5th favorite
      service.addFavorite({
        id: 5,
        media_type: 'movie',
        title: 'Movie 5',
        poster_path: null,
      });

      expect(service.getFavorites().length).toBe(4);
      expect(toastSpy.showToast).toHaveBeenCalledWith('Favorites are limited to 4 items.');
    });
  });

  describe('Custom Lists', () => {
    it('should create, add items to, and delete custom lists', () => {
      const list = service.createList('Sci-Fi Favorites', 'My top sci-fi');
      expect(list.id).toBeTruthy();
      expect(service.getList(list.id)?.name).toBe('Sci-Fi Favorites');

      service.addToList(list.id, {
        id: 157336,
        media_type: 'movie',
        title: 'Interstellar',
        poster_path: '/interstellar.jpg',
      });

      const updated = service.getList(list.id);
      expect(updated?.items.length).toBe(1);
      expect(updated?.items[0].title).toBe('Interstellar');

      service.deleteList(list.id);
      expect(service.getList(list.id)).toBeNull();
    });
  });

  describe('Guarded Storage & Quota Exceeded handling', () => {
    it('should purge volatile tmdb_cache_v2 keys if storage quota is hit', () => {
      localStorage.setItem('tmdb_cache_v2:test1', JSON.stringify({ data: 'foo' }));
      localStorage.setItem('tmdb_cache_v2:test2', JSON.stringify({ data: 'bar' }));

      // Spy on localStorage.setItem to simulate QuotaExceededError on first call, then succeed
      let callCount = 0;
      const originalSetItem = localStorage.setItem.bind(localStorage);
      spyOn(localStorage, 'setItem').and.callFake((key: string, value: string) => {
        callCount++;
        if (callCount === 1 && key === service.WATCHED_KEY) {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
        return originalSetItem(key, value);
      });

      const logged = service.logEntry({
        id: 123,
        media_type: 'movie',
        title: 'Test',
      });

      expect(logged).toBeTruthy();
      // Volatile caches should have been purged during retry
      expect(localStorage.getItem('tmdb_cache_v2:test1')).toBeNull();
    });
  });

  describe('Backup export and validated import', () => {
    it('should produce versioned JSON backup and safely import it with merge', () => {
      service.logEntry({ id: 1, media_type: 'movie', title: 'Film A', rating: 4 });
      service.addToWatchlist({ id: 2, media_type: 'movie', title: 'Film B', poster_path: null });

      const exportedJson = service.exportBackup();
      const parsed = JSON.parse(exportedJson);

      expect(parsed.version).toBe(service.SCHEMA_VERSION);
      expect(parsed.app).toBe('Open Movie Tracker');

      // Clear local data and import back
      localStorage.clear();
      const fresh = TestBed.inject(UserDataService);

      const result = fresh.importBackup(exportedJson, 'merge');
      expect(result.success).toBeTrue();
      expect(fresh.isWatched('movie', 1)).toBeTrue();
      expect(fresh.isOnWatchlist('movie', 2)).toBeTrue();
    });

    it('should reject invalid or corrupt JSON safely without throwing', () => {
      const result = service.importBackup('not valid json {{{{', 'merge');
      expect(result.success).toBeFalse();
      expect(result.message).toContain('Invalid JSON');
    });

    it('should support one-tap undo rollback after import', () => {
      service.logEntry({ id: 99, media_type: 'movie', title: 'Original Film' });
      const badBackup = JSON.stringify({
        data: {
          [service.WATCHED_KEY]: {},
        },
      });

      service.saveBackupSnapshot();
      service.importBackup(badBackup, 'replace');
      expect(service.isWatched('movie', 99)).toBeFalse();

      const undone = service.restoreBackupSnapshot();
      expect(undone).toBeTrue();
      expect(service.isWatched('movie', 99)).toBeTrue();
    });
  });

  describe('Write failures and cache consistency', () => {
    const quota = () => {
      const err = new Error('Quota exceeded');
      err.name = 'QuotaExceededError';
      return err;
    };

    it('purges any tmdb_cache_v* version and retries once', () => {
      localStorage.setItem('tmdb_cache_v1:a', '{}');
      localStorage.setItem('tmdb_cache_v3:b', '{}');
      const orig = localStorage.setItem.bind(localStorage);
      let first = true;
      spyOn(localStorage, 'setItem').and.callFake((k: string, v: string) => {
        if (first && k === service.WATCHLIST_KEY) {
          first = false;
          throw quota();
        }
        return orig(k, v);
      });
      expect(service.writeJson(service.WATCHLIST_KEY, { x: 1 })).toBeTrue();
      expect(localStorage.getItem('tmdb_cache_v1:a')).toBeNull();
      expect(localStorage.getItem('tmdb_cache_v3:b')).toBeNull();
    });

    it('does not leave a lying cache after a failed write and emits lastWriteFailed$', () => {
      service.logEntry({ id: 1, media_type: 'movie', title: 'Kept' });
      let emitted = 0;
      service.lastWriteFailed$.subscribe(() => emitted++);
      const orig = localStorage.setItem.bind(localStorage);
      spyOn(localStorage, 'setItem').and.callFake((k: string, v: string) => {
        if (k === service.WATCHED_KEY) throw quota();
        return orig(k, v);
      });
      service.logEntry({ id: 2, media_type: 'movie', title: 'Lost' });
      expect(emitted).toBe(1);
      expect(service.isWatched('movie', 2)).toBeFalse();
      expect(service.isWatched('movie', 1)).toBeTrue();
      service.removeWatched('movie', 1);
      expect(service.isWatched('movie', 1)).toBeTrue();
    });

    it('writeJson returns false on final failure', () => {
      spyOn(localStorage, 'setItem').and.callFake(() => {
        throw quota();
      });
      expect(service.writeJson('mva_x', { a: 1 })).toBeFalse();
      expect(service.readJson('mva_x', null)).toBeNull();
    });
  });

  describe('readJson robustness', () => {
    it('returns the fallback for null or wrong-kind JSON', () => {
      localStorage.setItem('mva_k1', 'null');
      localStorage.setItem('mva_k2', '[1,2]');
      localStorage.setItem('mva_k3', '{"a":1}');
      expect(service.readJson('mva_k1', { z: 1 })).toEqual({ z: 1 });
      expect(service.readJson<any>('mva_k2', {})).toEqual({});
      expect(service.readJson<any>('mva_k3', [])).toEqual([]);
      expect(service.readJson<any>('mva_k3', null)).toEqual({ a: 1 });
    });

    it('does not throw or advance the schema when migrating bad data', () => {
      localStorage.clear();
      localStorage.setItem('mva_watched', 'null');
      localStorage.setItem('mva_watchlist', '[]');
      localStorage.setItem('mva_settings', 'null');
      expect(() => new UserDataService(toastSpy)).not.toThrow();
    });

    it('keeps schema version when the migration write fails', () => {
      localStorage.clear();
      localStorage.setItem('mva_profile', '{}');
      const orig = localStorage.setItem.bind(localStorage);
      spyOn(localStorage, 'setItem').and.callFake((k: string, v: string) => {
        if (k === 'mva_watched') throw new Error('Quota');
        return orig(k, v);
      });
      new UserDataService(toastSpy);
      expect(localStorage.getItem('mva_schema_version')).not.toBe('5');
    });
  });

  describe('saveProfile, normalizeRating', () => {
    it('ignores undefined values in the patch', () => {
      service.saveProfile({ displayName: 'Ann' });
      service.saveProfile({ displayName: undefined, bio: 'hi' });
      expect(service.getProfile().displayName).toBe('Ann');
      expect(service.getProfile().bio).toBe('hi');
    });

    it('treats 0, negatives and NaN as no rating', () => {
      expect(service.normalizeRating(0)).toBeNull();
      expect(service.normalizeRating(-1)).toBeNull();
      expect(service.normalizeRating(NaN)).toBeNull();
      expect(service.normalizeRating(0.2)).toBe(0.5);
      expect(service.normalizeRating(7)).toBe(5);
      expect(service.normalizeRating(3.3)).toBe(3.5);
    });
  });

  describe('getStats robustness', () => {
    it('survives bad addedAt and malformed snapshots', () => {
      localStorage.setItem(
        service.WATCHLIST_KEY,
        JSON.stringify({ 'movie:1': { id: 1, media_type: 'movie', title: 'x', addedAt: 'garbage', snapshot: { runtimeMinutes: 'abc' } } }),
      );
      localStorage.setItem(
        service.WATCHED_KEY,
        JSON.stringify({
          a: { entryId: 'a', id: 5, media_type: 'movie', title: 'T', watchedAt: '2020-01-01', rating: 4,
            tags: 'oops', snapshot: { genres: 'Drama', directors: [1, 2], topCast: 'x', runtimeMinutes: '100' } },
        }),
      );
      service.invalidateCache();
      const stats = service.getStats();
      expect(stats.watchlistHealth.averageAgeDays).not.toBeNaN();
      expect(stats.watchlistHealth.runtimeToClearHours).toBe(1.8);
      expect(stats.totalHoursEstimated).not.toBeNaN();
      expect(stats.topGenres).toEqual([]);
    });
  });

  describe('clearAllData and clearWatchLog', () => {
    it('clearAllData removes mva_, tmdb_cache_v and import keys', () => {
      service.logEntry({ id: 1, media_type: 'movie', title: 'A' });
      localStorage.setItem('tmdb_cache_v9:z', '1');
      localStorage.setItem('mva_import_backup', '{}');
      localStorage.setItem('mva_import_session', '{}');
      localStorage.setItem('mva_import_match_cache', '{}');
      localStorage.setItem('other_key', 'keep');
      sessionStorage.setItem(service.BACKUP_KEY, '{}');
      service.clearAllData();
      expect(service.getWatchedCount()).toBe(0);
      expect(localStorage.getItem('tmdb_cache_v9:z')).toBeNull();
      expect(localStorage.getItem('mva_import_backup')).toBeNull();
      expect(localStorage.getItem('mva_import_session')).toBeNull();
      expect(localStorage.getItem('mva_import_match_cache')).toBeNull();
      expect(sessionStorage.getItem(service.BACKUP_KEY)).toBeNull();
      expect(localStorage.getItem('other_key')).toBe('keep');
      expect(Object.keys(localStorage).filter((k) => k.startsWith('mva_'))).toEqual([]);
    });

    it('clearWatchLog clears log, progress and import backup but keeps watchlist and settings', () => {
      service.logEntry({ id: 1, media_type: 'tv', title: 'Show' });
      service.addToWatchlist({ id: 2, media_type: 'movie', title: 'W', poster_path: null });
      service.saveSetting('theme', 'dark');
      service.toggleEpisodeWatched(1, 1, 1);
      service.setBackfillItemStatus('tv', 1, { status: 'done', attempts: 1 });
      localStorage.setItem('mva_import_backup', '{}');
      service.clearWatchLog();
      expect(service.getWatchedCount()).toBe(0);
      expect(service.isEpisodeWatched(1, 1, 1)).toBeFalse();
      expect(service.getBackfillStatus()).toEqual({});
      expect(localStorage.getItem('mva_import_backup')).toBeNull();
      expect(service.isOnWatchlist('movie', 2)).toBeTrue();
      expect(service.getSettings().theme).toBe('dark');
    });
  });

  describe('importBackup hardening', () => {
    const wrap = (data: any) => JSON.stringify({ app: 'Open Movie Tracker', data });

    it('rejects files with no recognised section', () => {
      const r = service.importBackup('{"foo":1}', 'merge');
      expect(r.success).toBeFalse();
      expect(r.message).toContain('isn\'t an Open Movie Tracker backup');
    });

    it('sanitises and counts skipped items', () => {
      const raw = wrap({
        mva_watched: {
          a: { entryId: 'a', id: 10, media_type: 'movie', title: 'Good', watchedAt: '2020-02-30', rating: 0, tags: ['x',
            5], review: 3, snapshot: { genres: 'bad', directors: [{ id: 1, name: 'D' }], runtimeMinutes: 90 } },
          b: { id: -3, media_type: 'movie', title: 'Bad id' },
          c: { id: 4, media_type: 'book', title: 'Bad type' },
          d: 'junk',
          ['__proto__']: { id: 1, media_type: 'movie', title: 'proto' },
        },
        mva_settings: { theme: 'dark', primaryColor: 'red', excludeLanguages: ['fr'], includeAdult: true, tmdbApiKey: 'SECRET',
          fadeWatched: true, defaultMediaTab: 'tv', hapticsEnabled: false, episodeWatched: { '1-1-1': true, bad: true } },
      });
      const r = service.importBackup(raw, 'merge');
      expect(r.success).toBeTrue();
      expect(r.importedCounts!.watched).toBe(1);
      expect(r.skippedCount).toBeGreaterThanOrEqual(3);
      expect(r.message).toMatch(/^Imported 1, skipped \d+/);
      const e = service.getWatchedEntry('movie', 10)!;
      expect(e.watchedAt).toBeNull();
      expect(e.dateUnknown).toBeTrue();
      expect(e.rating).toBeNull();
      expect(e.tags).toEqual(['x']);
      expect(e.review).toBe('');
      expect(e.snapshot!.genres).toBeUndefined();
      expect(e.snapshot!.directors!.length).toBe(1);
      const s = service.getSettings();
      expect(s.theme).toBe('dark');
      expect(s.fadeWatched).toBeTrue();
      for (const k of ['primaryColor', 'excludeLanguages', 'includeAdult', 'defaultMediaTab', 'hapticsEnabled']) {
        expect(k in s).toBeFalse();
      }
      expect(s.tmdbApiKey).toBe('');
      expect(service.isEpisodeWatched(1, 1, 1)).toBeTrue();
    });

    it('ignores removed settings already in localStorage', () => {
      localStorage.setItem('mva_settings', JSON.stringify({ theme: 'light', primaryColor: 'red', includeAdult: true, excludeLanguages: ['fr'] }));
      const s = service.getSettings();
      expect(s.theme).toBe('light');
      expect('primaryColor' in s).toBeFalse();
      expect('excludeLanguages' in s).toBeFalse();
    });

    it('replace clears absent sections and keeps the TMDB key', () => {
      service.saveSetting('tmdbApiKey', 'KEY');
      service.addToWatchlist({ id: 2, media_type: 'movie', title: 'W', poster_path: null });
      service.addFavorite({ id: 3, media_type: 'movie', title: 'F', poster_path: null });
      service.createList('L');
      service.saveSetting('theme', 'dark');
      const r = service.importBackup(wrap({ mva_watched: {} }), 'replace');
      expect(r.success).toBeTrue();
      expect(service.getWatchlist().length).toBe(0);
      expect(service.getFavorites().length).toBe(0);
      expect(service.getLists().length).toBe(0);
      expect(service.getSettings().theme).toBe('system');
      expect(service.getSettings().tmdbApiKey).toBe('KEY');
    });

    it('rolls back exactly on a failed write, removing keys that did not exist', () => {
      service.logEntry({ id: 99, media_type: 'movie', title: 'Original' });
      const before = localStorage.getItem(service.WATCHED_KEY);
      localStorage.removeItem(service.LISTS_KEY);
      expect(localStorage.getItem(service.LISTS_KEY)).toBeNull();
      const orig = localStorage.setItem.bind(localStorage);
      spyOn(localStorage, 'setItem').and.callFake((k: string, v: string) => {
        if (k === service.LISTS_KEY) throw new Error('Quota');
        return orig(k, v);
      });
      const r = service.importBackup(
        wrap({ mva_watched: { a: { id: 1, media_type: 'movie', title: 'New' } }, mva_lists: { l: { name: 'L', items: [] } } }),
        'replace',
      );
      expect(r.success).toBeFalse();
      expect(localStorage.getItem(service.WATCHED_KEY)).toBe(before);
      expect(localStorage.getItem(service.LISTS_KEY)).toBeNull();
      expect(service.isWatched('movie', 99)).toBeTrue();
      expect(service.isWatched('movie', 1)).toBeFalse();
    });

    it('exports without the TMDB API key', () => {
      service.saveSetting('tmdbApiKey', 'SECRET');
      const out = service.exportBackup();
      expect(out).not.toContain('SECRET');
      expect(out).not.toContain('tmdbApiKey');
    });
  });
});
