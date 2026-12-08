import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpHeaders } from '@angular/common/http';
import { TmdbService } from './tmdb.service';
import { UserDataService } from './user-data.service';

describe('TmdbService', () => {
  let service: TmdbService;
  let http: HttpTestingController;
  let onLine = true;

  const cacheKeys = () =>
    Object.keys(localStorage).filter((k) => k.startsWith('tmdb_cache_v3:'));

  function setup(): void {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [UserDataService],
    });
    service = TestBed.inject(TmdbService);
    http = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => {
    localStorage.clear();
    onLine = true;
    spyOnProperty(navigator, 'onLine', 'get').and.callFake(() => onLine);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('caches under a v3 key without the API key and deletes v2 keys at startup', () => {
    localStorage.setItem('tmdb_cache_v2:/movie/1?api_key=SECRET', '{}');
    setup();
    expect(localStorage.getItem('tmdb_cache_v2:/movie/1?api_key=SECRET')).toBeNull();

    let result: any;
    service.getMovieCredits(1).subscribe((r) => (result = r));
    http.expectOne((r) => r.url.includes('/movie/1/credits')).flush({ cast: [] });

    expect(result).toEqual({ cast: [] });
    const keys = cacheKeys();
    expect(keys.length).toBe(1);
    expect(keys[0]).not.toContain('api_key');
    expect(keys[0]).not.toContain(service.getApiKey() || 'SECRET');
    http.verify();
  });

  it('retries a 500 twice with backoff then succeeds', fakeAsync(() => {
    setup();
    let result: any;
    service.getMovieCredits(2).subscribe((r) => (result = r));

    http.expectOne((r) => r.url.includes('/movie/2/credits')).flush('x', { status: 500, statusText: 'err' });
    tick(999);
    http.expectNone((r) => r.url.includes('/movie/2/credits'));
    tick(1);
    http.expectOne((r) => r.url.includes('/movie/2/credits')).flush('x', { status: 503, statusText: 'err' });
    tick(3000);
    http.expectOne((r) => r.url.includes('/movie/2/credits')).flush({ ok: true });
    expect(result).toEqual({ ok: true });
    http.verify();
  }));

  it('gives up after 2 retries', fakeAsync(() => {
    setup();
    let error: any;
    service.getMovieCredits(3).subscribe({ error: (e) => (error = e) });
    http.expectOne((r) => r.url.includes('/movie/3/credits')).flush('x', { status: 500, statusText: 'err' });
    tick(1000);
    http.expectOne((r) => r.url.includes('/movie/3/credits')).flush('x', { status: 500, statusText: 'err' });
    tick(3000);
    http.expectOne((r) => r.url.includes('/movie/3/credits')).flush('x', { status: 500, statusText: 'err' });
    expect(error.status).toBe(500);
    http.verify();
  }));

  it('honours Retry-After on 429, capped at 10 s', fakeAsync(() => {
    setup();
    let result: any;
    service.getMovieCredits(4).subscribe((r) => (result = r));
    http
      .expectOne((r) => r.url.includes('/movie/4/credits'))
      .flush('x', { status: 429, statusText: 'Too Many', headers: new HttpHeaders({ 'Retry-After': '99' }) });
    tick(9999);
    http.expectNone((r) => r.url.includes('/movie/4/credits'));
    tick(1);
    http.expectOne((r) => r.url.includes('/movie/4/credits')).flush({ ok: 1 });
    expect(result).toEqual({ ok: 1 });
  }));

  it('does not retry 401 or 404', fakeAsync(() => {
    setup();
    const errors: number[] = [];
    service.getMovieCredits(5).subscribe({ error: (e) => errors.push(e.status) });
    http.expectOne((r) => r.url.includes('/movie/5/credits')).flush('x', { status: 401, statusText: 'no' });
    service.getMovieCredits(6).subscribe({ error: (e) => errors.push(e.status) });
    http.expectOne((r) => r.url.includes('/movie/6/credits')).flush('x', { status: 404, statusText: 'no' });
    tick(10000);
    expect(errors).toEqual([401, 404]);
    http.verify();
  }));

  it('times out after 15 s', fakeAsync(() => {
    setup();
    let error: any;
    service.getMovieCredits(7).subscribe({ error: (e) => (error = e) });
    http.expectOne((r) => r.url.includes('/movie/7/credits'));
    tick(15000);
    expect(error?.name).toBe('TimeoutError');
  }));

  it('serves an expired cache entry when the request fails', () => {
    setup();
    service.getMovieCredits(8).subscribe();
    http.expectOne((r) => r.url.includes('/movie/8/credits')).flush({ v: 'old' });
    const key = cacheKeys()[0];
    const old = JSON.parse(localStorage.getItem(key)!);
    old.timestamp = Date.now() - 1000 * 60 * 60 * 24 * 30;
    localStorage.setItem(key, JSON.stringify(old));

    let result: any;
    service.getMovieCredits(8).subscribe((r) => (result = r));
    http.expectOne((r) => r.url.includes('/movie/8/credits')).flush('x', { status: 404, statusText: 'no' });
    expect(result).toEqual({ v: 'old' });
    expect(localStorage.getItem(key)).not.toBeNull();
  });

  it('serves any cached entry offline without calling the network', () => {
    setup();
    service.getMovieCredits(9).subscribe();
    http.expectOne((r) => r.url.includes('/movie/9/credits')).flush({ v: 1 });
    onLine = false;
    let result: any;
    service.getMovieCredits(9).subscribe((r) => (result = r));
    http.expectNone((r) => r.url.includes('/movie/9/credits'));
    expect(result).toEqual({ v: 1 });
  });

  it('caps entry count and never throws on a quota error', () => {
    setup();
    (service as any).maxCacheEntries = 3;
    for (let i = 100; i < 106; i += 1) {
      service.getMovieCredits(i).subscribe();
      http.expectOne((r) => r.url.includes(`/movie/${i}/credits`)).flush({ i });
    }
    expect(cacheKeys().length).toBe(3);

    const realSet = Storage.prototype.setItem;
    let calls = 0;
    spyOn(Storage.prototype, 'setItem').and.callFake(function(this: Storage, k: string, v: string) {
      calls += 1;
      if (calls === 1) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      return realSet.call(this, k, v);
    });
    let result: any;
    service.getMovieCredits(200).subscribe((r) => (result = r));
    http.expectOne((r) => r.url.includes('/movie/200/credits')).flush({ i: 200 });
    expect(result).toEqual({ i: 200 });
    expect(localStorage.getItem(cacheKeys().find((k) => k.includes('/movie/200/'))!)).not.toBeNull();
  });
});
