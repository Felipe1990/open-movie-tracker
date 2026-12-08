import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ModalController } from '@ionic/angular';
import { firstValueFrom, timeout } from 'rxjs';
import { ToastService } from '../../services/toast.service';
import { describeTmdbError } from '../../services/tmdb-error';
import { UserDataService } from '../../services/user-data.service';

@Component({
  selector: 'app-api-key-sheet',
  templateUrl: './api-key-sheet.component.html',
  styleUrls: ['./api-key-sheet.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class ApiKeySheetComponent {
  value = '';
  saving = false;
  /** Inline error under the field (rejected key). */
  rejected = false;
  /** Set when TMDB could not be reached: offers "Save anyway". */
  unverified: string | null = null;
  confirmingReset = false;

  constructor(
    private modalCtrl: ModalController,
    private http: HttpClient,
    private userData: UserDataService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef,
  ) {}

  get currentKey(): string {
    return (this.userData.getSettings().tmdbApiKey || '').trim();
  }

  /** Only the last 4 characters are ever shown. */
  get currentState(): string {
    const key = this.currentKey;
    return key ? `Using your key ••••${key.slice(-4)}` : 'Using the bundled key';
  }

  get trimmed(): string {
    return this.value.trim();
  }

  get canSave(): boolean {
    return !!this.trimmed && this.trimmed !== this.currentKey && !this.saving;
  }

  onInput(value: string): void {
    this.value = value ?? '';
    this.rejected = false;
    this.unverified = null;
    this.cdr.markForCheck();
  }

  close(): void {
    this.modalCtrl.dismiss();
  }

  /** A rejected key (401) is never saved. If TMDB can't be reached we offer "Save anyway". */
  async save(): Promise<void> {
    if (!this.canSave) return;
    const key = this.trimmed;
    this.saving = true;
    this.rejected = false;
    this.unverified = null;
    this.cdr.markForCheck();
    try {
      await firstValueFrom(
        this.http
          .get('https://api.themoviedb.org/3/configuration', { params: { api_key: key } })
          .pipe(timeout(10000)),
      );
    } catch (err) {
      this.saving = false;
      if (err instanceof HttpErrorResponse && err.status === 401) {
        this.rejected = true;
      } else {
        this.unverified = `${describeTmdbError(err).message} You can still save the key without checking it.`;
      }
      this.cdr.markForCheck();
      return;
    }
    this.commit(key, 'API key saved');
  }

  saveAnyway(): void {
    if (!this.trimmed) return;
    this.commit(this.trimmed, 'API key saved (not verified)');
  }

  useBundled(): void {
    this.userData.saveSetting('tmdbApiKey', '');
    this.toast.showToast('Now using the bundled key', undefined, 'success');
    this.modalCtrl.dismiss({ changed: true });
  }

  private commit(key: string, message: string): void {
    this.userData.saveSetting('tmdbApiKey', key);
    this.toast.showToast(message, undefined, 'success');
    this.modalCtrl.dismiss({ changed: true });
  }
}
