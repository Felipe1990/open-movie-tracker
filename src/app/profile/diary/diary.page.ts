import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular';
import { CalendarDate } from 'src/app/services/calendar-date';
import { GRADE_ICON, GRADE_LABEL, Grade, gradeOf, gradeToEntryFields } from 'src/app/services/grade';
import {
  UserDataService,
  WatchedEntry,
} from 'src/app/services/user-data.service';

@Component({
  selector: 'app-diary',
  templateUrl: './diary.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class DiaryPage {
  readonly GRADE_LABEL = GRADE_LABEL;
  readonly gradeOf = gradeOf;

  gradeIcon(grade: Grade): string {
    return GRADE_ICON[grade].replace('-outline', '');
  }

  gradeColor(grade: Grade): string {
    return grade === 'like' ? 'primary' : grade === 'dislike' ? 'danger' : 'medium';
  }

  constructor(
    private userData: UserDataService,
    private actionSheetCtrl: ActionSheetController,
    private router: Router,
  ) {}

  get groupedEntries(): Array<{ month: string; entries: WatchedEntry[] }> {
    const entries = this.userData
      .getWatchedList()
      .filter((e) => !e.dateUnknown && e.watchedAt);

    const groups = new Map<string, WatchedEntry[]>();
    entries.forEach((entry) => {
      const month = CalendarDate.formatMonthYear(entry.watchedAt);
      const prev = groups.get(month) || [];
      prev.push(entry);
      groups.set(month, prev);
    });

    return Array.from(groups.entries()).map(([month, monthEntries]) => ({
      month,
      entries: monthEntries,
    }));
  }

  detailLink(entry: WatchedEntry): any[] {
    return entry.media_type === 'tv' ? ['/tv', entry.id] : ['/movie', entry.id];
  }

  poster(entry: WatchedEntry): string {
    return entry.poster_path
      ? `https://image.tmdb.org/t/p/w92${entry.poster_path}`
      : 'assets/no-image.png';
  }

  watchDate(entry: WatchedEntry): string {
    return CalendarDate.formatDisplay(entry.watchedAt, 'Date unknown');
  }

  watchDay(entry: WatchedEntry): string {
    return CalendarDate.getDay(entry.watchedAt);
  }

  watchMonth(entry: WatchedEntry): string {
    return CalendarDate.getMonthShort(entry.watchedAt);
  }

  goToDetail(entry: WatchedEntry) {
    this.router.navigate(this.detailLink(entry));
  }

  async openEntryActions(event: Event, entry: WatchedEntry) {
    event.preventDefault();
    event.stopPropagation();

    const actionSheet = await this.actionSheetCtrl.create({
      header: entry.title,
      buttons: [
        {
          text: 'Open details',
          icon: 'open-outline',
          handler: () => this.goToDetail(entry),
        },
        {
          text: gradeOf(entry) === 'like' ? 'Remove Like' : 'Mark as Like',
          icon: gradeOf(entry) === 'like' ? 'thumbs-down-outline' : GRADE_ICON.like,
          handler: () => {
            this.userData.logEntry({
              ...entry,
              ...gradeToEntryFields(
                gradeOf(entry) === 'like' ? null : 'like',
              ),
            });
          },
        },
        {
          text: 'Remove log',
          role: 'destructive',
          icon: 'trash-outline',
          handler: () => {
            this.userData.removeWatched(entry.media_type, entry.id);
          },
        },
        {
          text: 'Cancel',
          role: 'cancel',
        },
      ],
    });

    await actionSheet.present();
  }
}
