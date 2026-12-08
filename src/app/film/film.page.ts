import { reviewToPlainText } from '../reviews/review-text';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Grade, GRADE_ICON, GRADE_LABEL, gradeOf } from '../services/grade';
import { ModalController } from '@ionic/angular';
import { catchError, forkJoin, of } from 'rxjs';
import { ImageViewerComponent } from '../shared-module/image-viewer/image-viewer.component';
import { LogSheetService } from '../shared-module/log-sheet/log-sheet.service';
import { TmdbService } from '../services/tmdb.service';
import { describeTmdbError, TmdbErrorKind } from '../services/tmdb-error';
import { ToastService } from '../services/toast.service';
import { UserDataService, WatchlistEntry } from '../services/user-data.service';

@Component({
    selector: 'app-film',
    templateUrl: './film.page.html',
    styleUrls: ['./film.page.scss'],
    standalone: false
})
export class FilmPage implements OnInit {
  movie: any;
  credits: any;
  videos: any[] = [];
  images: any[] = [];
  private _slideshowIndex = 0;
  private _slideshowTimer: any = null;
  private _slideshowInterval = 5000;
  private _currentBackdrop: string | null = null;
  private _prevBackdrop: string | null = null;
  public _bgToggle = false;
  similar: any[] = [];
  recommendations: any[] = [];
  reviews: any[] = [];
  isLoading = true;
  errorMessage = '';
  errorRetryable = true;
  errorKind: TmdbErrorKind | null = null;
  private id = 0;

  constructor(
    private tmdb: TmdbService,
    private route: ActivatedRoute,
    private modalCtrl: ModalController,
    private logSheet: LogSheetService,
    private userData: UserDataService,
    private toast: ToastService,
  ) {}

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.isLoading = false;
      this.errorKind = 'not-found';
      this.errorMessage = 'This link doesn\'t point to a valid title.';
      this.errorRetryable = false;
      return;
    }
    this.id = id;
    this.load();
  }

  retry() {
    this.load();
  }

  private load() {
    const id = this.id;
    this.isLoading = true;
    this.errorKind = null;
    this.errorMessage = '';
    forkJoin({
      movie: this.tmdb.getMovie(id),
      credits: this.tmdb.getMovieCredits(id).pipe(catchError(() => of(null as any))),
      videos: this.tmdb.getMovieVideos(id).pipe(catchError(() => of({ results: [] } as any))),
      images: this.tmdb.getMovieImages(id).pipe(catchError(() => of({ backdrops: [] } as any))),
      similar: this.tmdb.getMovieSimilar(id).pipe(catchError(() => of({ results: [] } as any))),
      recommendations: this.tmdb.getMovieRecommendations(id).pipe(catchError(() => of({ results: [] } as any))),
      reviews: this.tmdb.getMovieReviews(id).pipe(catchError(() => of({ results: [] } as any))),
    }).subscribe({
      next: (data: any) => {
        this.movie = data.movie;
        this.credits = data.credits;
        this.videos = (data.videos?.results || []).filter(
          (v: any) => v.site === 'YouTube',
        );
        this.images = (data.images?.backdrops || []).slice(0, 20);
        if (this.images.length) {
          this._currentBackdrop = this._buildImageUrl(
            this.images[0]?.file_path,
            'auto',
          );
          this._prevBackdrop = this._currentBackdrop;
          this.startBackdropSlideshow();
        }
        this.similar = (data.similar?.results || []).map((i: any) => ({
          ...i,
          media_type: 'movie',
        }));
        this.recommendations = (data.recommendations?.results || []).map(
          (i: any) => ({ ...i, media_type: 'movie' }),
        );
        this.reviews = (data.reviews?.results || []).map((r: any) => ({
          ...r,
          plainContent: reviewToPlainText(r.content),
        }));
        this.isLoading = false;
      },
      error: (err) => {
        const local = this.userData.getWatchedEntry('movie', id);
        if (local) {
          this.movie = {
            id: local.id,
            title: local.title,
            poster_path: local.poster_path,
            release_date: local.release_date || (local.snapshot?.releaseYear ? `${local.snapshot.releaseYear}-01-01` : ''),
            runtime: local.snapshot?.runtimeMinutes,
            genres: local.snapshot?.genres || (local.tags || []).map((t, idx) => ({ id: idx, name: t })),
            overview: local.review ? `Your Logged Review: ${local.review}` : '',
            vote_average: local.snapshot?.tmdbVoteAverage || (local.rating ? local.rating * 2 : undefined),
            status: 'Released',
          };
          if (local.snapshot?.directors || local.snapshot?.topCast) {
            this.credits = {
              cast: local.snapshot?.topCast || [],
              crew: local.snapshot?.directors?.map((d) => ({ name: d.name, job: 'Director' })) || [],
            };
          }
        }
        if (!local) {
          const info = describeTmdbError(err);
          this.errorKind = info.kind;
          this.errorMessage = info.message;
          this.errorRetryable = info.retryable;
        }
        this.isLoading = false;
      },
    });
  }

  ngOnDestroy() {
    this.stopBackdropSlideshow();
  }

  get backdropUrl(): string {
    if (this._currentBackdrop) {
      return this._currentBackdrop;
    }
    if (this.movie?.backdrop_path) {
      return this._buildImageUrl(this.movie.backdrop_path, 'auto');
    }
    return '';
  }

  private _preferredSize(): string {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
    const needed = Math.ceil(vw * dpr);

    if (needed <= 360) {
      return 'w300';
    }
    if (needed <= 800) {
      return 'w780';
    }
    if (needed <= 1400) {
      return 'w1280';
    }
    return 'original';
  }

  private _buildImageUrl(path: string | undefined, size = 'auto') {
    if (!path) {
      return '';
    }
    const chosen = size === 'auto' ? this._preferredSize() : size;
    return `https://image.tmdb.org/t/p/${chosen}${path}`;
  }

  startBackdropSlideshow() {
    this.stopBackdropSlideshow();
    if (!this.images || !this.images.length) {
      return;
    }
    this._slideshowIndex = 0;
    this._slideshowTimer = setInterval(() => {
      this._slideshowIndex = (this._slideshowIndex + 1) % this.images.length;
      const next = this._buildImageUrl(
        this.images[this._slideshowIndex]?.file_path,
        'auto',
      );
      this._prevBackdrop = this._currentBackdrop;
      this._currentBackdrop = next;
      this._bgToggle = !this._bgToggle;
    }, this._slideshowInterval);
  }

  stopBackdropSlideshow() {
    if (this._slideshowTimer) {
      clearInterval(this._slideshowTimer);
      this._slideshowTimer = null;
    }
  }

  get posterUrl(): string {
    return this.movie?.poster_path
      ? `https://image.tmdb.org/t/p/w342${this.movie.poster_path}`
      : 'assets/no-image.png';
  }

  get fullPosterUrl(): string {
    return this.movie?.poster_path
      ? `https://image.tmdb.org/t/p/original${this.movie.poster_path}`
      : 'assets/no-image.png';
  }

  async openPoster() {
    const modal = await this.modalCtrl.create({
      component: ImageViewerComponent,
      componentProps: { src: this.fullPosterUrl, alt: this.movie?.title },
    });
    await modal.present();
  }

  get backdropA(): string | null {
    if (this._bgToggle) {
      return this._currentBackdrop;
    }
    return this._prevBackdrop || this._currentBackdrop;
  }

  get backdropB(): string | null {
    if (this._bgToggle) {
      return this._prevBackdrop || this._currentBackdrop;
    }
    return this._currentBackdrop;
  }

  get runtimeDisplay(): string {
    if (!this.movie?.runtime) return '';
    const h = Math.floor(this.movie.runtime / 60);
    const m = this.movie.runtime % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  get year(): string {
    return this.movie?.release_date?.substring(0, 4) || '';
  }

  get trailerKey(): string | null {
    return (
      this.videos.find((v: any) => v.type === 'Trailer')?.key ||
      this.videos[0]?.key ||
      null
    );
  }

  get cast(): any[] {
    return (this.credits?.cast || []).slice(0, 20);
  }

  get crewDirectors(): any[] {
    return (this.credits?.crew || []).filter((c: any) => c.job === 'Director');
  }

  get contentRating(): string {
    const results = this.movie?.release_dates?.results || [];
    const us = results.find((r: any) => r.iso_3166_1 === 'US');
    const releaseDates = us?.release_dates || [];
    const rated = releaseDates.find((rd: any) => rd.certification);
    return rated?.certification || '';
  }

  get languageName(): string {
    const code = this.movie?.original_language || '';
    if (!code) return '';
    try {
      return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code.toUpperCase();
    } catch {
      return code.toUpperCase();
    }
  }

  /** Status is only worth showing when it is not the boring default. */
  get showStatus(): boolean {
    const s = (this.movie?.status || '').toLowerCase();
    return !!s && s !== 'released';
  }

  get userGrade(): Grade | null {
    if (!this.movie) {
      return null;
    }
    return gradeOf(this.userData.getWatchedEntry('movie', this.movie.id));
  }

  get userGradeIcon(): string {
    return this.userGrade ? GRADE_ICON[this.userGrade].replace('-outline', '') : '';
  }

  get userGradeLabel(): string {
    return this.userGrade ? GRADE_LABEL[this.userGrade] : '';
  }

  isWatched(): boolean {
    return this.movie ? this.userData.isWatched('movie', this.movie.id) : false;
  }

  async openLogSheet() {
    if (!this.movie) {
      return;
    }
    await this.logSheet.open({
      id: this.movie.id,
      media_type: 'movie',
      title: this.movie.title || '',
      poster_path: this.movie.poster_path || null,
      release_date: this.movie.release_date,
    });
  }

  get onWatchlist(): boolean {
    return !!this.movie && this.userData.isOnWatchlist('movie', this.movie.id);
  }

  toggleWatchlist() {
    if (!this.movie) {
      return;
    }
    if (this.onWatchlist) {
      this.userData.removeFromWatchlist('movie', this.movie.id);
      this.toast.showToast('Removed from watchlist.');
    } else {
      this.userData.addToWatchlist(this.buildWatchlistItem());
      this.toast.showToast('Added to watchlist.');
    }
  }

  openTrailer() {
    const key = this.trailerKey;
    if (key && /^[A-Za-z0-9_-]{11}$/.test(key)) {
      window.open(`https://www.youtube.com/watch?v=${key}`, '_blank');
    }
  }

  share() {
    const url = `https://www.themoviedb.org/movie/${this.movie?.id}`;
    if (navigator.share) {
      navigator.share({
        title: this.movie?.title,
        text: this.movie?.overview,
        url,
      });
    } else {
      window.open(url, '_blank');
    }
  }

  get shouldFadePoster(): boolean {
    return this.userData.getSettings().fadeWatched && this.isWatched();
  }

  private buildWatchlistItem(): Omit<WatchlistEntry, 'addedAt'> {
    return {
      id: this.movie.id,
      media_type: 'movie',
      title: this.movie.title || '',
      poster_path: this.movie.poster_path || null,
      release_date: this.movie.release_date,
    };
  }
}
