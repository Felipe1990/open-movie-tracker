import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { AlertController, IonModal, ModalController, Platform } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { GRADE_LABEL, Grade, gradeOf, gradeToEntryFields } from 'src/app/services/grade';
import { CalendarDate } from 'src/app/services/calendar-date';
import { ToastService } from 'src/app/services/toast.service';
import {
  UserDataService,
  WatchedEntry,
  WatchlistEntry,
} from 'src/app/services/user-data.service';

export interface LogSheetItem {
  id: number;
  media_type: 'movie' | 'tv';
  title: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
}

@Component({
  selector: 'app-log-sheet',
  templateUrl: './log-sheet.component.html',
  styleUrls: ['./log-sheet.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class LogSheetComponent implements OnInit, OnDestroy {
  @Input() item!: LogSheetItem;

  private backButtonSub?: Subscription;

  existing: WatchedEntry | null = null;
  grade: Grade | null = null;
  rewatch = false;
  review = '';
  tags: string[] = [];
  tagInput = '';
  watchedAt = CalendarDate.today();
  watchlistEnabled = false;
  tagsExpanded = false;
  tempWatchedAt = CalendarDate.today();
  private initialState = '';

  @ViewChild('dateModal') dateModal!: IonModal;

  constructor(
    private modalCtrl: ModalController,
    private alertCtrl: AlertController,
    private userData: UserDataService,
    private toast: ToastService,
    private platform: Platform,
  ) {}

  ngOnInit(): void {
    this.backButtonSub = this.platform.backButton.subscribeWithPriority(100, () => {
      this.cancel();
    });
    if (!this.item) {
      return;
    }
    this.existing = this.userData.getWatchedEntry(
      this.item.media_type,
      this.item.id,
    );
    this.watchlistEnabled = this.userData.isOnWatchlist(
      this.item.media_type,
      this.item.id,
    );

    if (this.existing) {
      this.grade = gradeOf(this.existing);
      this.rewatch = this.existing.rewatch;
      this.review = this.existing.review || '';
      this.tags = [...(this.existing.tags || [])];
      if (this.tags.length) {
        this.tagsExpanded = true;
      }
      this.watchedAt = this.existing.watchedAt ?? '';
    }
    this.initialState = this.stateKey();
  }

  get posterUrl(): string {
    return this.item?.poster_path
      ? `https://image.tmdb.org/t/p/w185${this.item.poster_path}`
      : 'assets/no-image.png';
  }

  get displayTitle(): string {
    return this.item?.title || 'Untitled';
  }

  get yearLabel(): string {
    const date = this.item?.release_date || this.item?.first_air_date || '';
    return date ? date.substring(0, 4) : '';
  }

  get reviewLength(): number {
    return (this.review || '').length;
  }

  get today(): string {
    return CalendarDate.today();
  }

  /** Date shown in the user's locale format; storage stays YYYY-MM-DD. */
  get formattedWatchDate(): string {
    return this.formatLocal(this.watchedAt) || 'Select date';
  }

  get formattedTempDate(): string {
    return this.formatLocal(this.tempWatchedAt);
  }

  get isEditing(): boolean {
    return !!this.existing;
  }

  get saveLabel(): string {
    return this.existing ? 'Save changes' : 'Save';
  }

  get sheetEyebrow(): string {
    return this.existing ? 'Edit log' : 'Log';
  }

  /** New logs can always be saved; edits only once something changed. */
  get canSave(): boolean {
    return !this.existing || this.stateKey() !== this.initialState;
  }

  get gradeAnnouncement(): string {
    return this.grade ? `Grade: ${GRADE_LABEL[this.grade]}` : 'Grade cleared';
  }

  onGradeChange(grade: Grade | null): void {
    this.grade = grade;
  }

  setToday(): void {
    this.tempWatchedAt = this.today;
  }

  addTag(): void {
    const raw = this.tagInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length);
    raw.forEach((tag) => {
      if (!this.tags.includes(tag)) {
        this.tags.push(tag);
      }
    });
    this.tagInput = '';
  }

  removeTag(tag: string): void {
    this.tags = this.tags.filter((t) => t !== tag);
  }

  openDatePicker(): void {
    this.tempWatchedAt = this.watchedAt || this.today;
    this.dateModal.present();
  }

  onTempDateChange(value: string | string[] | null): void {
    if (value) {
      this.tempWatchedAt = Array.isArray(value) ? value[0] : value;
    }
  }

  confirmDate(): void {
    if (this.tempWatchedAt) {
      this.watchedAt = this.tempWatchedAt;
    }
  }


  async save(): Promise<void> {
    if (!this.item) {
      return;
    }

    const watchlistItem = this.buildWatchlistItem();

    this.userData.logEntry({
      id: this.item.id,
      media_type: this.item.media_type,
      title: this.item.title,
      poster_path: this.item.poster_path,
      watchedAt: this.watchedAt,
      rewatch: this.rewatch,
      ...gradeToEntryFields(this.grade),
      review: this.review || '',
      tags: this.tags,
      release_date: this.item.release_date,
      first_air_date: this.item.first_air_date,
    });

    if (this.watchlistEnabled) {
      this.userData.addToWatchlist(watchlistItem);
    } else {
      this.userData.removeFromWatchlist(this.item.media_type, this.item.id);
    }

    const gradePart = this.grade ? ` · ${GRADE_LABEL[this.grade]}` : '';
    const verb = this.existing ? 'Updated' : 'Logged';
    await this.modalCtrl.dismiss();
    this.toast.showToast(`${verb} ${this.displayTitle}${gradePart}`, undefined, 'success');
  }

  async removeLog(): Promise<void> {
    const removed = this.existing;
    if (!removed) {
      return;
    }
    const when = removed.watchedAt ? ` from ${this.formatLocal(removed.watchedAt)}` : '';
    const alert = await this.alertCtrl.create({
      header: 'Remove this log?',
      message: `Your log of ${this.displayTitle}${when}, including its grade, review and tags, will be removed. The title stays on your watchlist if it is there.`,
      buttons: [
        { text: 'Keep log', role: 'cancel' },
        {
          text: 'Remove log',
          role: 'destructive',
          handler: async () => {
            this.userData.removeWatched(this.item.media_type, this.item.id, removed.entryId);
            await this.modalCtrl.dismiss();
            this.toast.showActionToast(
              'Log removed',
              'Undo',
              () => {
                this.userData.logEntry({ ...removed });
              },
              6000,
              'success',
            );
          },
        },
      ],
    });
    await alert.present();
  }

  ngOnDestroy(): void {
    this.backButtonSub?.unsubscribe();
  }

  cancel(): void {
    this.modalCtrl.dismiss();
  }

  private buildWatchlistItem(): Omit<WatchlistEntry, 'addedAt'> {
    return {
      id: this.item.id,
      media_type: this.item.media_type,
      title: this.item.title,
      poster_path: this.item.poster_path,
      release_date: this.item.release_date,
      first_air_date: this.item.first_air_date,
    };
  }

  private formatLocal(dateStr: string | null | undefined): string {
    const parts = CalendarDate.parse(dateStr);
    if (!parts) {
      return '';
    }
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
      new Date(parts.year, parts.month - 1, parts.day),
    );
  }

  private stateKey(): string {
    return JSON.stringify([
      this.grade,
      this.rewatch,
      this.review,
      this.tags,
      this.watchedAt,
      this.watchlistEnabled,
    ]);
  }
}
