import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TmdbService } from '../services/tmdb.service';
import { describeTmdbError, TmdbErrorKind } from '../services/tmdb-error';
import { ToastService } from '../services/toast.service';
import { UserDataService } from '../services/user-data.service';

@Component({
  selector: 'app-tv-season',
  templateUrl: './tv-season.page.html',
  styleUrls: ['./tv-season.page.scss'],
  standalone: false,
})
export class TvSeasonPage implements OnInit {
  tvId = 0;
  season: any;
  isLoading = true;
  errorMessage = '';
  errorRetryable = true;
  errorKind: TmdbErrorKind | null = null;
  private seasonNumber = 0;

  constructor(
    private route: ActivatedRoute,
    private tmdb: TmdbService,
    private userData: UserDataService,
    private toast: ToastService,
  ) {}

  ngOnInit() {
    this.tvId = Number(this.route.snapshot.paramMap.get('id'));
    this.seasonNumber = Number(this.route.snapshot.paramMap.get('seasonNumber'));
    if (
      !Number.isInteger(this.tvId) ||
      this.tvId <= 0 ||
      !Number.isInteger(this.seasonNumber) ||
      this.seasonNumber < 0
    ) {
      this.isLoading = false;
      this.errorKind = 'not-found';
      this.errorMessage = 'This link doesn\'t point to a valid title.';
      this.errorRetryable = false;
      return;
    }
    this.load();
  }

  retry() {
    this.load();
  }

  private load() {
    this.isLoading = true;
    this.errorKind = null;
    this.errorMessage = '';
    this.tmdb.getTvSeason(this.tvId, this.seasonNumber).subscribe({
      next: (data: any) => {
        this.season = data;
        this.isLoading = false;
      },
      error: (err) => {
        const info = describeTmdbError(err);
        this.errorKind = info.kind;
        this.errorMessage = info.message;
        this.errorRetryable = info.retryable;
        this.isLoading = false;
      },
    });
  }

  isEpisodeWatched(seasonNum: number, epNum: number): boolean {
    return this.userData.isEpisodeWatched(this.tvId, seasonNum, epNum);
  }

  toggleEpisode(ep: any) {
    this.userData.toggleEpisodeWatched(
      this.tvId,
      this.season.season_number,
      ep.episode_number,
    );
  }

  get watchedCount(): number {
    if (!this.season?.episodes) {
      return 0;
    }
    return this.season.episodes.filter((ep: any) =>
      this.isEpisodeWatched(this.season.season_number, ep.episode_number),
    ).length;
  }

  get isAllWatched(): boolean {
    if (!this.season?.episodes?.length) {
      return false;
    }
    return this.watchedCount === this.season.episodes.length;
  }

  toggleAllWatched() {
    if (!this.season?.episodes?.length) {
      return;
    }
    const seasonNumber = this.season.season_number;
    const epNums: number[] = this.season.episodes.map((ep: any) => ep.episode_number);
    if (this.isAllWatched) {
      this.userData.unmarkSeasonWatched(this.tvId, seasonNumber, epNums);
      this.toast.showActionToast(
        'All episodes unmarked',
        'Undo',
        () => this.userData.markSeasonWatched(this.tvId, seasonNumber, epNums),
        5000,
        'success',
      );
    } else {
      const newlyMarked = epNums.filter((n) => !this.isEpisodeWatched(seasonNumber, n));
      this.userData.markSeasonWatched(this.tvId, seasonNumber, epNums);
      this.toast.showActionToast(
        `Marked ${epNums.length} episodes watched`,
        'Undo',
        () => this.userData.unmarkSeasonWatched(this.tvId, seasonNumber, newlyMarked),
        5000,
        'success',
      );
    }
  }
}
