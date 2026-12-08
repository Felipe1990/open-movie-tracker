import { Component, OnDestroy, ViewChild } from '@angular/core';
import { IonSearchbar } from '@ionic/angular';
import { Subject, Subscription, of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  switchMap,
  tap,
} from 'rxjs/operators';
import { TmdbService } from '../services/tmdb.service';
import { describeTmdbError, TmdbErrorKind } from '../services/tmdb-error';
import { RecentSearchesService } from '../services/recent-searches.service';

export type ResultFilter = 'all' | 'movie' | 'tv' | 'person';

@Component({
  selector: 'app-search',
  templateUrl: './search.page.html',
  styleUrls: ['./search.page.scss'],
  standalone: false,
})
export class SearchPage implements OnDestroy {
  @ViewChild(IonSearchbar) searchbar?: IonSearchbar;

  query = '';
  results: any[] = [];
  isLoading = false;
  /** Term of the last search that finished (null if none). */
  searchedTerm: string | null = null;
  errorMessage = '';
  errorRetryable = true;
  errorKind: TmdbErrorKind | null = null;

  filter: ResultFilter = 'all';
  recent: string[] = [];
  readonly filters: { key: ResultFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'movie', label: 'Movies' },
    { key: 'tv', label: 'TV' },
    { key: 'person', label: 'People' },
  ];
  readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  private forceRerun = false;
  private searchSubject = new Subject<string>();
  private searchSub: Subscription;

  constructor(
    private tmdb: TmdbService,
    private recentSearches: RecentSearchesService,
  ) {
    this.recent = this.recentSearches.getAll();
    this.searchSub = this.searchSubject
      .pipe(
        map((q) => (q || '').trim()),
        debounceTime(350),
        distinctUntilChanged((a, b) => a === b && !this.forceRerun),
        tap((q) => {
          this.forceRerun = false;
          this.isLoading = q.length >= 2;
          this.errorKind = null;
          if (q.length < 2) {
            this.results = [];
            this.searchedTerm = null;
          }
        }),
        switchMap((q) =>
          q.length < 2
            ? of(null)
            : this.tmdb.searchMulti(q).pipe(
                map((res: any) => ({ q, res })),
                catchError((err) => of({ q, err })),
              ),
        ),
      )
      .subscribe((out: any) => {
        this.isLoading = false;
        if (!out) {
          return;
        }
        if (out.err) {
          const info = describeTmdbError(out.err);
          this.results = [];
          this.searchedTerm = null;
          this.errorKind = info.kind;
          this.errorMessage = info.message;
          this.errorRetryable = info.retryable;
          return;
        }
        this.errorKind = null;
        this.results = (out.res?.results || []).filter(
          (r: any) => r.media_type !== 'person' || r.known_for,
        );
        this.searchedTerm = out.q;
      });
  }

  ionViewWillEnter() {
    this.recent = this.recentSearches.getAll();
  }

  ionViewDidEnter() {
    this.searchbar?.setFocus();
  }

  ngOnDestroy() {
    this.searchSub.unsubscribe();
  }

  onSearch(value: string | null | undefined) {
    const next = value || '';
    if (next.trim() !== this.query.trim()) {
      this.filter = 'all';
    }
    this.query = next;
    this.searchSubject.next(this.query);
  }

  /** Runs a recent query again. */
  useRecent(q: string) {
    this.onSearch(q);
    this.searchbar?.setFocus();
  }

  removeRecent(q: string, event: Event) {
    event.stopPropagation();
    this.recentSearches.remove(q);
    this.recent = this.recentSearches.getAll();
  }

  clearRecent() {
    this.recentSearches.clear();
    this.recent = [];
  }

  /** Remembers the query that led to an opened result. */
  onOpenResult() {
    this.recentSearches.add(this.query);
    this.recent = this.recentSearches.getAll();
  }

  setFilter(f: ResultFilter) {
    this.filter = f;
  }

  count(f: ResultFilter): number {
    return f === 'all'
      ? this.results.length
      : this.results.filter((r) => this.typeOf(r) === f).length;
  }

  get filtered(): any[] {
    return this.filter === 'all'
      ? this.results
      : this.results.filter((r) => this.typeOf(r) === this.filter);
  }

  get showRecent(): boolean {
    return (
      this.query.trim().length < 2 && !this.isLoading && !this.errorKind
    );
  }

  private typeOf(item: any): ResultFilter {
    return item.media_type === 'tv'
      ? 'tv'
      : item.media_type === 'person'
        ? 'person'
        : 'movie';
  }

  /** Re-runs the current query after a failure. */
  retry() {
    this.errorKind = null;
    this.isLoading = true;
    this.forceRerun = true;
    this.searchSubject.next(this.query);
  }

  get showNoResults(): boolean {
    return (
      !this.isLoading &&
      this.searchedTerm !== null &&
      this.searchedTerm === this.query.trim() &&
      !this.results.length
    );
  }

  getRoute(item: any): any[] {
    if (item.media_type === 'tv') {
      return ['/tv', item.id];
    }
    if (item.media_type === 'person') {
      return ['/person', item.id];
    }
    return ['/movie', item.id];
  }

  getPoster(item: any): string {
    const path = item.poster_path || item.profile_path;
    return path
      ? `https://image.tmdb.org/t/p/w185${path}`
      : 'assets/no-image.png';
  }

  getTitle(item: any): string {
    return item.title || item.name || '';
  }

  getSubtitle(item: any): string {
    if (item.media_type === 'person') {
      return item.known_for_department || '';
    }
    return (item.release_date || item.first_air_date || '').substring(0, 4);
  }
}
