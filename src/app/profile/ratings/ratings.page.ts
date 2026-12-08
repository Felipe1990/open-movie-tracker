import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarDate } from 'src/app/services/calendar-date';
import {
  GRADES,
  GRADE_ICON,
  GRADE_LABEL,
  Grade,
  gradeOf,
} from 'src/app/services/grade';
import {
  UserDataService,
  WatchedEntry,
} from 'src/app/services/user-data.service';

@Component({
  selector: 'app-ratings',
  templateUrl: './ratings.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class RatingsPage {
  activeTab: 'all' | 'movie' | 'tv' = 'all';
  gradeFilter: 'all' | Grade = 'all';
  sortBy: 'grade' | 'recent' = 'grade';

  readonly GRADES = GRADES;
  readonly GRADE_LABEL = GRADE_LABEL;
  readonly gradeOf = gradeOf;

  constructor(private userData: UserDataService) {}

  /** Latest graded entry per title, filtered by media type. */
  get gradedEntries(): WatchedEntry[] {
    const latest = new Map<string, WatchedEntry>();
    Object.values(this.userData.getWatched()).forEach((entry) => {
      const key = `${entry.media_type}:${entry.id}`;
      const prev = latest.get(key);
      if (!prev || this.compareRecent(entry, prev) < 0) {
        latest.set(key, entry);
      }
    });
    return Array.from(latest.values()).filter(
      (entry) =>
        gradeOf(entry) !== null &&
        (this.activeTab === 'all' || entry.media_type === this.activeTab),
    );
  }

  get gradeCounts(): Record<Grade, number> {
    const counts: Record<Grade, number> = { like: 0, meh: 0, dislike: 0 };
    this.gradedEntries.forEach((entry) => counts[gradeOf(entry)!]++);
    return counts;
  }

  get visibleEntries(): WatchedEntry[] {
    const entries = this.gradedEntries.filter(
      (entry) =>
        this.gradeFilter === 'all' || gradeOf(entry) === this.gradeFilter,
    );
    if (this.sortBy === 'grade') {
      const rank = (e: WatchedEntry) => GRADES.indexOf(gradeOf(e)!);
      return entries.sort(
        (a, b) => rank(a) - rank(b) || this.compareRecent(a, b),
      );
    }
    return entries.sort((a, b) => this.compareRecent(a, b));
  }

  gradeIcon(grade: Grade, filled = true): string {
    return filled ? GRADE_ICON[grade].replace('-outline', '') : GRADE_ICON[grade];
  }

  gradeColor(grade: Grade): string {
    return grade === 'like' ? 'primary' : grade === 'dislike' ? 'danger' : 'medium';
  }

  detailLink(entry: WatchedEntry): any[] {
    return entry.media_type === 'tv' ? ['/tv', entry.id] : ['/movie', entry.id];
  }

  poster(entry: WatchedEntry): string {
    return entry.poster_path
      ? `https://image.tmdb.org/t/p/w342${entry.poster_path}`
      : 'assets/no-image.png';
  }

  /** Negative when `a` is more recent than `b`. */
  private compareRecent(a: WatchedEntry, b: WatchedEntry): number {
    if (a.dateUnknown && !b.dateUnknown) return 1;
    if (!a.dateUnknown && b.dateUnknown) return -1;
    return CalendarDate.compare(b.watchedAt, a.watchedAt);
  }
}
