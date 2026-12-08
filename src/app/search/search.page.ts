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

  private searchSubject = new Subject<string>();
  private searchSub: Subscription;

  constructor(private tmdb: TmdbService) {
    this.searchSub = this.searchSubject
      .pipe(
        map((q) => (q || '').trim()),
        debounceTime(350),
        distinctUntilChanged(),
        tap((q) => {
          this.isLoading = q.length >= 2;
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
                catchError(() => of({ q, res: { results: [] } })),
              ),
        ),
      )
      .subscribe((out: any) => {
        this.isLoading = false;
        if (!out) {
          return;
        }
        this.results = (out.res?.results || []).filter(
          (r: any) => r.media_type !== 'person' || r.known_for,
        );
        this.searchedTerm = out.q;
      });
  }

  ionViewDidEnter() {
    this.searchbar?.setFocus();
  }

  ngOnDestroy() {
    this.searchSub.unsubscribe();
  }

  onSearch(value: string | null | undefined) {
    this.query = value || '';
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
      return item.known_for_department || 'Person';
    }
    const year = (item.release_date || item.first_air_date || '').substring(
      0,
      4,
    );
    const label = item.media_type === 'tv' ? 'TV Show' : 'Movie';
    return `${label}${year ? ' · ' + year : ''}`;
  }
}
