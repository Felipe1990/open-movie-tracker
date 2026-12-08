import { reviewToPlainText } from '../reviews/review-text';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Grade, GRADE_ICON, GRADE_LABEL, gradeOf } from '../services/grade';
import { ModalController } from '@ionic/angular';
import { catchError, forkJoin, of } from 'rxjs';
import { ImageViewerComponent } from '../shared-module/image-viewer/image-viewer.component';
import { TmdbService } from '../services/tmdb.service';
import { describeTmdbError, TmdbErrorKind } from '../services/tmdb-error';
import { LogSheetService } from '../shared-module/log-sheet/log-sheet.service';
import { ToastService } from '../services/toast.service';
import { UserDataService, WatchlistEntry } from '../services/user-data.service';

@Component({
    selector: 'app-tv',
    templateUrl: './tv.page.html',
    styleUrls: ['./tv.page.scss'],
    standalone: false
})
export class TvPage implements OnInit {
  show: any;
  credits: any;
  videos: any[] = [];
  images: any[] = [];
  // slideshow state
  private _slideshowIndex = 0;
  private _slideshowTimer: any = null;
  private _slideshowInterval = 5000; // ms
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
    private router: Router,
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
      show: this.tmdb.getTvDetails(id),
      credits: this.tmdb.getTvCredits(id).pipe(catchError(() => of(null as any))),
      videos: this.tmdb.getTvVideos(id).pipe(catchError(() => of({ results: [] } as any))),
      images: this.tmdb.getTvImages(id).pipe(catchError(() => of({ backdrops: [] } as any))),
      similar: this.tmdb.getTvSimilar(id).pipe(catchError(() => of({ results: [] } as any))),
      recommendations: this.tmdb.getTvRecommendations(id).pipe(catchError(() => of({ results: [] } as any))),
      reviews: this.tmdb.getTvReviews(id).pipe(catchError(() => of({ results: [] } as any))),
    }).subscribe({
      next: (data: any) => {
        this.show = data.show;
        this.credits = data.credits;
        this.videos = (data.videos?.results || []).filter(
          (v: any) => v.site === 'YouTube',
        );
        this.images = (data.images?.backdrops || []).slice(0, 20);
        // initialize slideshow backdrop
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
          media_type: 'tv',
        }));
        this.recommendations = (data.recommendations?.results || []).map(
          (i: any) => ({ ...i, media_type: 'tv' }),
        );
        this.reviews = (data.reviews?.results || []).map((r: any) => ({
          ...r,
          plainContent: reviewToPlainText(r.content),
        }));
        this.isLoading = false;
      },
      error: (err) => {
        const local = this.userData.getWatchedEntry('tv', id);
        if (local) {
          this.show = {
            id: local.id,
            name: local.title,
            poster_path: local.poster_path,
            first_air_date: local.first_air_date || (local.snapshot?.releaseYear ? `${local.snapshot.releaseYear}-01-01` : ''),
            episode_run_time: local.snapshot?.runtimeMinutes ? [local.snapshot.runtimeMinutes] : [],
            genres: local.snapshot?.genres || (local.tags || []).map((t, idx) => ({ id: idx, name: t })),
            overview: local.review ? `Your Logged Review: ${local.review}` : '',
            vote_average: local.snapshot?.tmdbVoteAverage || (local.rating ? local.rating * 2 : undefined),
            status: 'Ended',
            seasons: [],
          };
          if (local.snapshot?.topCast) {
            this.credits = {
              cast: local.snapshot.topCast,
              crew: local.snapshot?.directors?.map((d) => ({ name: d.name, job: 'Creator' })) || [],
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
    if (this.show?.backdrop_path) {
      return this._buildImageUrl(this.show.backdrop_path, 'auto');
    }
    return '';
  }

  private _preferredSize(): string {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
    const needed = Math.ceil(vw * dpr);

    // Conservative thresholds: avoid picking w1280 for most phones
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
    return this.show?.poster_path
      ? `https://image.tmdb.org/t/p/w342${this.show.poster_path}`
      : 'assets/no-image.png';
  }

  get fullPosterUrl(): string {
    return this.show?.poster_path
      ? `https://image.tmdb.org/t/p/original${this.show.poster_path}`
      : 'assets/no-image.png';
  }

  async openPoster() {
    const modal = await this.modalCtrl.create({
      component: ImageViewerComponent,
      componentProps: { src: this.fullPosterUrl, alt: this.show?.name },
    });
    await modal.present();
  }

  get backdropA(): string | null {
    // when _bgToggle is true, A is current; otherwise it's prev or current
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

  get firstAirYear(): string {
    return this.show?.first_air_date?.substring(0, 4) || '';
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

  get creators(): string {
    return (this.show?.created_by || []).map((c: any) => c.name).join(', ');
  }

  get creatorsWithPhotos(): any[] {
    return this.show?.created_by || [];
  }

  get genres(): string {
    return (this.show?.genres || []).map((g: any) => g.name).join(', ');
  }

  get contentRating(): string {
    const results = this.show?.content_ratings?.results || [];
    const us = results.find((r: any) => r.iso_3166_1 === 'US');
    return us?.rating || '';
  }

  get episodeRuntime(): number | null {
    const rt = this.show?.episode_run_time || [];
    return rt.length > 0 ? rt[0] : null;
  }

  get languageName(): string {
    const code = this.show?.original_language || '';
    if (!code) return '';
    try {
      return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code.toUpperCase();
    } catch {
      return code.toUpperCase();
    }
  }

  /** Status is only worth showing when it is not the boring default. */
  get showStatus(): boolean {
    const s = (this.show?.status || '').toLowerCase();
    return !!s && s !== 'ended';
  }

  openTrailer() {
    const key = this.trailerKey;
    if (key && /^[A-Za-z0-9_-]{11}$/.test(key)) {
      window.open(`https://www.youtube.com/watch?v=${key}`, '_blank');
    }
  }

  share() {
    const url = `https://www.themoviedb.org/tv/${this.show?.id}`;
    if (navigator.share) {
      navigator.share({
        title: this.show?.name,
        text: this.show?.overview,
        url,
      });
    } else {
      window.open(url, '_blank');
    }
  }

  get userGrade(): Grade | null {
    if (!this.show) {
      return null;
    }
    return gradeOf(this.userData.getWatchedEntry('tv', this.show.id));
  }

  get userGradeIcon(): string {
    return this.userGrade ? GRADE_ICON[this.userGrade].replace('-outline', '') : '';
  }

  get userGradeLabel(): string {
    return this.userGrade ? GRADE_LABEL[this.userGrade] : '';
  }

  isWatched(): boolean {
    return this.show ? this.userData.isWatched('tv', this.show.id) : false;
  }

  async openLogSheet() {
    if (!this.show) {
      return;
    }
    await this.logSheet.open({
      id: this.show.id,
      media_type: 'tv',
      title: this.show.name || '',
      poster_path: this.show.poster_path || null,
      first_air_date: this.show.first_air_date,
    });
  }

  get onWatchlist(): boolean {
    return !!this.show && this.userData.isOnWatchlist('tv', this.show.id);
  }

  toggleWatchlist() {
    if (!this.show) {
      return;
    }
    if (this.onWatchlist) {
      this.userData.removeFromWatchlist('tv', this.show.id);
      this.toast.showToast('Removed from watchlist.');
    } else {
      this.userData.addToWatchlist(this.buildWatchlistItem());
      this.toast.showToast('Added to watchlist.');
    }
  }

  isEpisodeWatched(seasonNum: number, epNum: number): boolean {
    return this.userData.isEpisodeWatched(
      this.show?.id,
      seasonNum,
      epNum,
    );
  }

  toggleEpisode(seasonNum: number, epNum: number) {
    this.userData.toggleEpisodeWatched(this.show.id, seasonNum, epNum);
  }

  openSeason(season: any) {
    if (!this.show?.id || season?.season_number === undefined) {
      return;
    }
    this.router.navigate(['/tv', this.show.id, 'season', season.season_number]);
  }

  isSeasonWatched(season: any): boolean {
    if (!this.show?.id || !season?.episode_count) {
      return false;
    }
    return this.userData.isSeasonFullyWatched(
      this.show.id,
      season.season_number,
      season.episode_count,
    );
  }

  toggleSeasonWatched(season: any) {
    if (!this.show?.id || !season?.episode_count) {
      return;
    }
    const epNums = Array.from(
      { length: season.episode_count },
      (_, i) => i + 1,
    );
    if (this.isSeasonWatched(season)) {
      this.userData.unmarkSeasonWatched(
        this.show.id,
        season.season_number,
        epNums,
      );
    } else {
      this.userData.markSeasonWatched(
        this.show.id,
        season.season_number,
        epNums,
      );
    }
  }

  markSeasonWatched(season: any) {
    const epNums = Array.from(
      { length: season.episode_count },
      (_, i) => i + 1,
    );
    this.userData.markSeasonWatched(
      this.show.id,
      season.season_number,
      epNums,
    );
  }

  get shouldFadePoster(): boolean {
    return this.userData.getSettings().fadeWatched && this.isWatched();
  }

  private buildWatchlistItem(): Omit<WatchlistEntry, 'addedAt'> {
    return {
      id: this.show.id,
      media_type: 'tv',
      title: this.show.name || '',
      poster_path: this.show.poster_path || null,
      first_air_date: this.show.first_air_date,
    };
  }
}
