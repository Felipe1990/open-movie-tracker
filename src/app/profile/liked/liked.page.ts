import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarDate } from 'src/app/services/calendar-date';
import { GRADE_ICON, GRADE_LABEL, Grade, gradeOf } from 'src/app/services/grade';
import {
  UserDataService,
  WatchedEntry,
} from 'src/app/services/user-data.service';

@Component({
  selector: 'app-liked',
  templateUrl: './liked.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class LikedPage {
  activeTab: 'all' | 'movie' | 'tv' = 'all';
  searchTerm = '';

  readonly GRADE_LABEL = GRADE_LABEL;
  readonly gradeOf = gradeOf;

  gradeIcon(grade: Grade): string {
    return GRADE_ICON[grade].replace('-outline', '');
  }

  gradeColor(grade: Grade): string {
    return grade === 'like' ? 'primary' : grade === 'dislike' ? 'danger' : 'medium';
  }

  constructor(public userData: UserDataService) {}

  get likedEntries(): WatchedEntry[] {
    const latest = new Map<string, WatchedEntry>();
    Object.values(this.userData.getWatched()).forEach((entry) => {
      const key = `${entry.media_type}:${entry.id}`;
      const prev = latest.get(key);
      if (!prev || this.isNewer(entry, prev)) {
        latest.set(key, entry);
      }
    });
    const all = Array.from(latest.values())
      .filter((entry) => gradeOf(entry) === 'like')
      .sort((a, b) => {
        if (a.dateUnknown && !b.dateUnknown) return 1;
        if (!a.dateUnknown && b.dateUnknown) return -1;
        return CalendarDate.compare(b.watchedAt, a.watchedAt);
      });

    if (this.activeTab === 'all') {
      return this.filterSearch(all);
    }
    return this.filterSearch(
      all.filter((entry) => entry.media_type === this.activeTab),
    );
  }

  poster(entry: WatchedEntry): string {
    return entry.poster_path
      ? `https://image.tmdb.org/t/p/w342${entry.poster_path}`
      : 'assets/no-image.png';
  }

  watchedDate(entry: WatchedEntry): string {
    return CalendarDate.formatDisplay(entry.watchedAt, 'Date unknown');
  }

  private filterSearch(entries: WatchedEntry[]): WatchedEntry[] {
    const q = this.searchTerm.trim().toLowerCase();
    if (!q) {
      return entries;
    }
    return entries.filter((entry) => entry.title.toLowerCase().includes(q));
  }

  private isNewer(a: WatchedEntry, b: WatchedEntry): boolean {
    if (a.dateUnknown && !b.dateUnknown) return false;
    if (!a.dateUnknown && b.dateUnknown) return true;
    return CalendarDate.compare(a.watchedAt, b.watchedAt) > 0;
  }
}
