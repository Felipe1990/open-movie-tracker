import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarDate } from 'src/app/services/calendar-date';
import { GRADE_ICON, GRADE_LABEL, Grade, gradeOf } from 'src/app/services/grade';
import {
  UserDataService,
  WatchedEntry,
} from 'src/app/services/user-data.service';

@Component({
  selector: 'app-user-reviews',
  templateUrl: './user-reviews.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class UserReviewsPage {
  searchTerm = '';

  readonly GRADE_LABEL = GRADE_LABEL;
  readonly gradeOf = gradeOf;

  gradeIcon(grade: Grade): string {
    return GRADE_ICON[grade].replace('-outline', '');
  }

  gradeColor(grade: Grade): string {
    return grade === 'like' ? 'primary' : grade === 'dislike' ? 'danger' : 'medium';
  }

  constructor(private userData: UserDataService) {}

  get reviewEntries(): WatchedEntry[] {
    const base = Object.values(this.userData.getWatched())
      .filter((entry) => !!entry.review.trim())
      .sort((a, b) => {
        if (a.dateUnknown && !b.dateUnknown) return 1;
        if (!a.dateUnknown && b.dateUnknown) return -1;
        return CalendarDate.compare(b.watchedAt, a.watchedAt);
      });

    const q = this.searchTerm.trim().toLowerCase();
    if (!q) {
      return base;
    }
    return base.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.review.toLowerCase().includes(q),
    );
  }

  detailLink(entry: WatchedEntry): any[] {
    return entry.media_type === 'tv' ? ['/tv', entry.id] : ['/movie', entry.id];
  }

  poster(entry: WatchedEntry): string {
    return entry.poster_path
      ? `https://image.tmdb.org/t/p/w185${entry.poster_path}`
      : 'assets/no-image.png';
  }

  watchDate(entry: WatchedEntry): string {
    return CalendarDate.formatDisplay(entry.watchedAt, 'Date unknown');
  }
}
