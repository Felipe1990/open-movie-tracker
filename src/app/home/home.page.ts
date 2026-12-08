import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { HapticFeedbackService } from '../services/haptic-feedback.service';
import { NetworkService } from '../services/network.service';
import { TmdbService } from '../services/tmdb.service';
import { describeTmdbError, TmdbErrorKind } from '../services/tmdb-error';
import { UserDataService } from '../services/user-data.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  standalone: false,
})
export class HomePage implements OnInit, OnDestroy {
  trendingMovies: any[] = [];
  watchlist: any[] = [];
  welcomeName = 'Felipe';
  isLoading = true;
  errorMessage = '';
  errorRetryable = true;
  errorKind: TmdbErrorKind | null = null;
  isOffline = !navigator.onLine;
  private networkSub = Subscription.EMPTY;

  constructor(
    private tmdb: TmdbService,
    private network: NetworkService,
    private haptics: HapticFeedbackService,
    private userData: UserDataService,
  ) {}

  ngOnInit() {
    this.networkSub = this.network.isOnline$.subscribe((isOnline) => {
      this.isOffline = !isOnline;
    });
    this.loadData();
  }

  ionViewWillEnter() {
    this.loadWatchlist();
    this.loadWelcomeName();
  }

  ngOnDestroy() {
    this.networkSub.unsubscribe();
  }

  private loadWatchlist() {
    this.watchlist = this.userData.getWatchlist();
  }

  private loadWelcomeName() {
    const name = (this.userData.getProfile().displayName || '').trim();
    this.welcomeName = name && name !== 'Movie Fan' ? name : 'Felipe';
  }

  loadData(event?: any) {
    this.isLoading = true;
    this.errorKind = null;
    this.loadWatchlist();
    this.loadWelcomeName();
    this.tmdb.getTrendingMovies(1).subscribe({
      next: (data: any) => {
        this.trendingMovies = (data?.results || []).map((i: any) => ({
          ...i,
          media_type: 'movie',
        }));
        this.isLoading = false;
      },
      error: (err) => {
        this.trendingMovies = [];
        const info = describeTmdbError(err);
        this.errorKind = info.kind;
        this.errorMessage = info.message;
        this.errorRetryable = info.retryable;
        this.isLoading = false;
        event?.target.complete();
      },
      complete: () => {
        event?.target.complete();
      },
    });
  }

  retry() {
    this.loadData();
  }

  doRefresh(event: any) {
    this.haptics.lightImpact();
    this.loadData(event);
  }
}
