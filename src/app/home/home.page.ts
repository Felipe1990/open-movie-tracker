import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { HapticFeedbackService } from '../services/haptic-feedback.service';
import { NetworkService } from '../services/network.service';
import { TmdbService } from '../services/tmdb.service';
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
      error: () => {
        this.isLoading = false;
        event?.target.complete();
      },
      complete: () => {
        event?.target.complete();
      },
    });
  }

  doRefresh(event: any) {
    this.haptics.lightImpact();
    this.loadData(event);
  }
}
