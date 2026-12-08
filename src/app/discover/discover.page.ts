import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { HapticFeedbackService } from '../services/haptic-feedback.service';
import { TmdbService } from '../services/tmdb.service';
import { ToastService } from '../services/toast.service';
import { UserDataService } from '../services/user-data.service';

interface Genre {
  id: number;
  name: string;
}

interface Slot {
  genre: Genre | null;
  movie: any | null;
  spinning: boolean;
  revealed: boolean;
  label: string;
}

const SLOT_COUNT = 5;
const MIN_SPIN_MS = 900;
const CYCLE_MS = 80;
const STOP_GAP_MS = 250;
const MAX_PAGES = 3;
const MAX_RANDOM_PAGE = 10;

@Component({
  selector: 'app-discover',
  templateUrl: './discover.page.html',
  styleUrls: ['./discover.page.scss'],
  standalone: false,
})
export class DiscoverPage implements OnDestroy {
  slots: Slot[] = Array.from({ length: SLOT_COUNT }, () => this.emptySlot());
  isSpinning = false;
  hasSpun = false;
  error = false;

  private genres: Genre[] = [];
  private intervals: any[] = [];
  private timeouts: any[] = [];

  constructor(
    private tmdb: TmdbService,
    private userData: UserDataService,
    private haptics: HapticFeedbackService,
    private toast: ToastService,
    private router: Router,
  ) {}

  ngOnDestroy() {
    this.clearTimers();
  }

  private emptySlot(): Slot {
    return { genre: null, movie: null, spinning: false, revealed: false, label: '?' };
  }

  private get reducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  private clearTimers() {
    this.intervals.forEach((i) => clearInterval(i));
    this.timeouts.forEach((t) => clearTimeout(t));
    this.intervals = [];
    this.timeouts = [];
  }

  private shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private loadGenres(): Observable<Genre[]> {
    if (this.genres.length) return of(this.genres);
    return this.tmdb.getMovieGenres().pipe(
      map((r) => {
        this.genres = r?.genres ?? [];
        return this.genres;
      }),
    );
  }

  /** Up to MAX_PAGES random pages for a genre; stops once one has an unwatched movie. */
  private fetchGenre(genre: Genre): Observable<any[]> {
    const fetchPage = (attempt: number, maxPage: number): Observable<any[]> =>
      this.tmdb
        .discoverMovies({
          with_genres: String(genre.id),
          sort_by: 'popularity.desc',
          'vote_count.gte': 200,
          page: 1 + Math.floor(Math.random() * maxPage),
        })
        .pipe(
          catchError(() => of(null)),
          switchMap((res) => {
            const movies = ((res?.results ?? []) as any[]).filter((m) => this.isCandidate(m));
            const max = Math.max(1, Math.min(res?.total_pages ?? MAX_RANDOM_PAGE, MAX_RANDOM_PAGE));
            if (movies.length || attempt >= MAX_PAGES) return of(movies);
            return fetchPage(attempt + 1, max);
          }),
        );
    return fetchPage(1, MAX_RANDOM_PAGE);
  }

  /** A movie we may show: has an id and has not been watched. */
  private isCandidate(movie: any): boolean {
    return movie?.id != null && !this.userData.isWatched('movie', movie.id);
  }

  spin() {
    if (this.isSpinning) return;
    this.isSpinning = true;
    this.error = false;
    this.clearTimers();
    this.haptics.lightImpact();

    const reduced = this.reducedMotion;
    this.slots = this.slots.map(() => ({
      ...this.emptySlot(),
      spinning: !reduced,
    }));

    const startedAt = Date.now();
    let names: string[] = this.genres.map((g) => g.name);

    const startCycling = () => {
      if (reduced || !names.length) return;
      this.slots.forEach((slot, i) => {
        const id = setInterval(() => {
          if (slot.spinning) {
            slot.label = names[Math.floor(Math.random() * names.length)];
          }
        }, CYCLE_MS + i * 7);
        this.intervals.push(id);
      });
    };
    startCycling();

    this.loadGenres()
      .pipe(
        switchMap((all) => {
          if (!names.length) {
            names = all.map((g) => g.name);
            startCycling();
          }
          const picked = this.shuffle(all).slice(0, SLOT_COUNT);
          return forkJoin(
            picked.map((g) => this.fetchGenre(g).pipe(map((m) => ({ genre: g, movies: m })))),
          );
        }),
        catchError(() => of(null)),
      )
      .subscribe((results) => {
        const wait = reduced ? 0 : Math.max(0, MIN_SPIN_MS - (Date.now() - startedAt));
        this.timeouts.push(setTimeout(() => this.finish(results), wait));
      });
  }

  private finish(results: { genre: Genre; movies: any[] }[] | null) {
    this.intervals.forEach((i) => clearInterval(i));
    this.intervals = [];

    if (!results || results.every((r) => !r.movies.length)) {
      this.error = true;
      this.slots = this.slots.map(() => this.emptySlot());
      this.isSpinning = false;
      return;
    }

    const used = new Set<number>();
    const assigned = results.map((r) => {
      const avail = r.movies.filter((m) => !used.has(m.id));
      const movie = avail.length ? avail[Math.floor(Math.random() * avail.length)] : null;
      if (movie) used.add(movie.id);
      return { genre: r.genre, movie };
    });

    const reduced = this.reducedMotion;
    assigned.forEach((a, i) => {
      const reveal = () => {
        const slot = this.slots[i];
        slot.genre = a.genre;
        slot.movie = a.movie;
        slot.label = a.genre.name;
        slot.spinning = false;
        slot.revealed = true;
        if (i === assigned.length - 1) {
          this.isSpinning = false;
          this.hasSpun = true;
        }
      };
      if (reduced) reveal();
      else this.timeouts.push(setTimeout(reveal, i * STOP_GAP_MS));
    });
    this.hasSpun = true;
  }

  poster(movie: any): string {
    return movie?.poster_path
      ? `https://image.tmdb.org/t/p/w185${movie.poster_path}`
      : 'assets/no-image.png';
  }

  year(movie: any): string {
    return movie?.release_date ? movie.release_date.slice(0, 4) : '';
  }

  open(movie: any) {
    this.router.navigate(['/movie', movie.id]);
  }

  isOnWatchlist(movie: any): boolean {
    return this.userData.isOnWatchlist('movie', movie.id);
  }

  toggleWatchlist(event: Event, movie: any) {
    event.stopPropagation();
    if (this.userData.isOnWatchlist('movie', movie.id)) {
      this.userData.removeFromWatchlist('movie', movie.id);
      this.toast.showToast('Removed from watchlist');
    } else {
      this.userData.addToWatchlist({
        id: movie.id,
        media_type: 'movie',
        title: movie.title,
        poster_path: movie.poster_path ?? null,
        release_date: movie.release_date,
      });
      this.toast.showToast('Added to watchlist');
    }
  }
}
