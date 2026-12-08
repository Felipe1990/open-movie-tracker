import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular';
import { CalendarDate } from 'src/app/services/calendar-date';
import {
  GRADES,
  GRADE_ICON,
  GRADE_LABEL,
  Grade,
  gradeOf,
  gradeToEntryFields,
} from 'src/app/services/grade';
import { ToastService } from 'src/app/services/toast.service';
import { UserDataService, WatchedEntry } from 'src/app/services/user-data.service';

type Filter = 'all' | Grade | 'reviewed';
type SortMode = 'date' | 'grade';

const FILTERS: readonly Filter[] = ['all', 'like', 'meh', 'dislike', 'reviewed'];
const FILTER_LABEL: Record<Filter, string> = {
  all: 'All',
  like: 'Like',
  meh: 'Meh',
  dislike: 'Dislike',
  reviewed: 'Reviewed',
};

interface Row {
  key: string;
  entry: WatchedEntry;
  link: any[];
  poster: string;
  year: string;
  date: string;
  grade: Grade | null;
  review: string;
}

interface Group {
  key: string;
  label: string;
  rows: Row[];
}

@Component({
  selector: 'app-watched',
  templateUrl: './watched.page.html',
  styleUrls: ['./watched.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class WatchedPage implements OnInit {
  readonly filters = FILTERS;
  readonly FILTER_LABEL = FILTER_LABEL;
  readonly GRADE_LABEL = GRADE_LABEL;

  filter: Filter = 'all';
  sort: SortMode = 'date';

  total = 0;
  counts: Record<Filter, number> = { all: 0, like: 0, meh: 0, dislike: 0, reviewed: 0 };
  groups: Group[] = [];
  visibleCount = 0;

  private rows: Row[] = [];

  constructor(
    private userData: UserDataService,
    private route: ActivatedRoute,
    private router: Router,
    private actionSheetCtrl: ActionSheetController,
    private cdr: ChangeDetectorRef,
    private toast: ToastService,
  ) {}

  ngOnInit() {
    this.readParams();
  }

  ionViewWillEnter() {
    this.readParams();
    this.load();
  }

  private readParams() {
    const params = this.route.snapshot.queryParamMap;
    const f = params.get('filter') as Filter;
    const s = params.get('sort') as SortMode;
    this.filter = FILTERS.includes(f) ? f : 'all';
    this.sort = s === 'grade' ? 'grade' : 'date';
  }

  private load() {
    this.rows = this.userData.getWatchedList().map((entry) => ({
      key: entry.entryId || `${entry.media_type}:${entry.id}`,
      entry,
      link: entry.media_type === 'tv' ? ['/tv', entry.id] : ['/movie', entry.id],
      poster: entry.poster_path
        ? `https://image.tmdb.org/t/p/w92${entry.poster_path}`
        : 'assets/no-image.png',
      year: (entry.release_date || entry.first_air_date || '').slice(0, 4),
      date: entry.dateUnknown || !entry.watchedAt
        ? 'Date unknown'
        : CalendarDate.formatDisplay(entry.watchedAt, 'Date unknown'),
      grade: gradeOf(entry),
      review: (entry.review || '').trim(),
    }));
    this.total = this.rows.length;
    const counts: Record<Filter, number> = { all: this.rows.length, like: 0, meh: 0, dislike: 0, reviewed: 0 };
    for (const r of this.rows) {
      if (r.grade) counts[r.grade]++;
      if (r.review) counts.reviewed++;
    }
    this.counts = counts;
    this.rebuild();
  }

  private rebuild() {
    const f = this.filter;
    const rows = this.rows.filter((r) =>
      f === 'all' ? true : f === 'reviewed' ? !!r.review : r.grade === f,
    );
    this.visibleCount = rows.length;
    this.groups = this.sort === 'grade' ? this.groupByGrade(rows) : this.groupByMonth(rows);
    this.cdr.markForCheck();
  }

  private groupByMonth(rows: Row[]): Group[] {
    // rows are already newest first, unknown dates last
    const map = new Map<string, Group>();
    for (const r of rows) {
      const unknown = r.entry.dateUnknown || !r.entry.watchedAt;
      const label = unknown ? 'Date unknown' : CalendarDate.formatMonthYear(r.entry.watchedAt);
      let g = map.get(label);
      if (!g) {
        g = { key: label, label, rows: [] };
        map.set(label, g);
      }
      g.rows.push(r);
    }
    return Array.from(map.values());
  }

  private groupByGrade(rows: Row[]): Group[] {
    const groups: Group[] = [];
    for (const grade of GRADES) {
      const list = rows.filter((r) => r.grade === grade);
      if (list.length) groups.push({ key: grade, label: GRADE_LABEL[grade], rows: list });
    }
    const none = rows.filter((r) => !r.grade);
    if (none.length) groups.push({ key: 'none', label: 'Not graded', rows: none });
    return groups;
  }

  setFilter(value: Filter) {
    if (value === this.filter) return;
    this.filter = value;
    this.syncUrl();
    this.rebuild();
  }

  setSort(value: SortMode) {
    if (value === this.sort) return;
    this.sort = value;
    this.syncUrl();
    this.rebuild();
  }

  private syncUrl() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        filter: this.filter === 'all' ? null : this.filter,
        sort: this.sort === 'date' ? null : this.sort,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  gradeIcon(grade: Grade): string {
    return GRADE_ICON[grade].replace('-outline', '');
  }

  gradeColor(grade: Grade): string {
    return grade === 'like' ? 'primary' : grade === 'dislike' ? 'danger' : 'medium';
  }

  private removeEntry(row: Row) {
    const item = row.entry;
    this.userData.removeWatched(item.media_type, item.id, item.entryId);
    this.load();
    void this.toast.showActionToast(
      `Removed “${item.title}” from Watched`,
      'Undo',
      () => {
        this.userData.logEntry(item);
        this.load();
      },
      5000,
      'success',
    );
  }

  async openEntryActions(event: Event, row: Row) {
    event.preventDefault();
    event.stopPropagation();
    const item = row.entry;
    const isLike = row.grade === 'like';
    const actionSheet = await this.actionSheetCtrl.create({
      header: item.title,
      buttons: [
        {
          text: 'Open details',
          icon: 'open-outline',
          handler: () => {
            this.router.navigate(row.link);
          },
        },
        {
          text: isLike ? 'Remove Like' : 'Mark as Like',
          icon: isLike ? 'close-circle-outline' : GRADE_ICON.like,
          handler: () => {
            this.userData.logEntry({ ...item, ...gradeToEntryFields(isLike ? null : 'like') });
            this.load();
          },
        },
        {
          text: 'Remove log',
          role: 'destructive',
          icon: 'trash-outline',
          handler: () => this.removeEntry(row),
        },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await actionSheet.present();
  }
}
