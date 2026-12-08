import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
} from '@angular/core';
import { AlertController, ModalController } from '@ionic/angular';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import packageJson from '../../../package.json';
import { ToastService } from '../services/toast.service';
import { describeTmdbError } from '../services/tmdb-error';
import { AppSettings, UserDataService } from '../services/user-data.service';
import { LetterboxdImportService } from '../services/letterboxd-import.service';
import { LetterboxdExportService } from '../services/letterboxd-export.service';
import { MetadataBackfillService } from '../services/metadata-backfill.service';
import { CalendarDate } from '../services/calendar-date';
import { LetterboxdArchive } from '../services/letterboxd-archive';
import { LetterboxdImportModalComponent } from './letterboxd-import-modal/letterboxd-import-modal.component';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class SettingsPage {
  readonly appVersion = packageJson?.version ?? '0.0.1';

  constructor(
    public userData: UserDataService,
    private alertCtrl: AlertController,
    private modalCtrl: ModalController,
    private toast: ToastService,
    private letterboxdImport: LetterboxdImportService,
    private letterboxdExport: LetterboxdExportService,
    private metadataBackfill: MetadataBackfillService,
    private cdr: ChangeDetectorRef,
    private http: HttpClient,
  ) {}

  get settings(): AppSettings {
    return this.userData.getSettings();
  }

  setFadeWatched(value: boolean) {
    this.userData.saveSetting('fadeWatched', value);
  }

  async editTmdbApiKey() {
    const currentKey = this.settings.tmdbApiKey || '';
    const alert = await this.alertCtrl.create({
      header: 'TMDb API Key',
      message:
        'Enter your personal TMDb API key (v3 auth), or leave empty to use the bundled default key.',
      inputs: [
        {
          name: 'apiKey',
          type: 'text',
          placeholder: 'Personal API key (optional)',
          value: currentKey,
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reset to Default',
          handler: () => {
            this.userData.saveSetting('tmdbApiKey', '');
            this.toast.showToast('Reset to default TMDb API key.');
            this.cdr.markForCheck();
          },
        },
        {
          text: 'Save',
          handler: (data) => {
            void this.validateAndSaveApiKey((data.apiKey || '').trim());
          },
        },
      ],
    });
    await alert.present();
  }

  /**
   * Checks the key against TMDB before saving it. A rejected key (401) is never saved.
   * If TMDB can't be reached we can't tell, so we ask: the user may be offline and
   * still want to store a key they know is right.
   */
  private async validateAndSaveApiKey(key: string): Promise<void> {
    if (!key) {
      this.userData.saveSetting('tmdbApiKey', '');
      this.toast.showToast('Using default API key.');
      this.cdr.markForCheck();
      return;
    }
    try {
      await firstValueFrom(
        this.http
          .get('https://api.themoviedb.org/3/configuration', { params: { api_key: key } })
          .pipe(timeout(10000)),
      );
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        this.toast.showToast('TMDB rejected this API key.');
        return;
      }
      const info = describeTmdbError(err);
      const confirm = await this.alertCtrl.create({
        header: 'Couldn\'t verify the key',
        message: `${info.message} Save this key anyway?`,
        buttons: [
          { text: 'Don\'t save', role: 'cancel' },
          {
            text: 'Save anyway',
            handler: () => {
              this.userData.saveSetting('tmdbApiKey', key);
              this.toast.showToast('API key saved (not verified).');
              this.cdr.markForCheck();
            },
          },
        ],
      });
      await confirm.present();
      return;
    }
    this.userData.saveSetting('tmdbApiKey', key);
    this.toast.showToast('API key saved');
    this.cdr.markForCheck();
  }

  exportData() {
    const backupJson = this.userData.exportBackup();
    const blob = new Blob([backupJson], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = CalendarDate.today();
    a.download = `open-movie-tracker-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.toast.showToast('Data exported successfully.');
  }

  async importData() {
    const alert = await this.alertCtrl.create({
      header: 'Import Backup',
      message: 'Choose how to import your backup data:',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Merge with existing',
          handler: () => this.triggerFileInput('merge'),
        },
        {
          text: 'Replace all data',
          role: 'destructive',
          handler: () => this.triggerFileInput('replace'),
        },
      ],
    });
    await alert.present();
  }

  private triggerFileInput(mode: 'merge' | 'replace') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (event: any) => {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const result = this.userData.importBackup(e.target.result, mode);
        this.toast.showToast(result.message);
        if (result.success) {
          this.cdr.markForCheck();
        }
      };
      reader.onerror = () => {
        this.toast.showToast('Could not read the selected file.');
      };
      reader.readAsText(file);
    };
    input.click();
  }

  get hasLetterboxdBackup(): boolean {
    return this.letterboxdImport.hasBackup();
  }

  get missingMetadataCount(): number {
    return this.userData.getMissingSnapshotTitles().length;
  }

  get backfillProgress$() {
    return this.metadataBackfill.getProgress();
  }

  startMetadataBackfill(): void {
    this.metadataBackfill.start();
  }

  importLetterboxd(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,.csv';
    input.multiple = true;
    input.onchange = async (event: any) => {
      const files: FileList | null = event.target.files;
      if (!files || !files.length) return;

      try {
        let extractedFiles: Record<string, string> = {};
        if (files.length === 1 && files[0].name.toLowerCase().endsWith('.zip')) {
          const buffer = await files[0].arrayBuffer();
          const unzipped = LetterboxdArchive.unzip(new Uint8Array(buffer));
          extractedFiles = unzipped.files;
        } else {
          extractedFiles = await LetterboxdArchive.readFiles(files);
        }

        if (!Object.keys(extractedFiles).length) {
          this.toast.showToast('No valid Letterboxd CSV files found.');
          return;
        }

        const modal = await this.modalCtrl.create({
          component: LetterboxdImportModalComponent,
          componentProps: {
            files: extractedFiles,
          },
        });

        await modal.present();
        const { data } = await modal.onWillDismiss();
        if (data?.success) {
          this.cdr.markForCheck();
        }
      } catch (err: any) {
        this.toast.showToast(`Error reading export: ${err?.message || 'Invalid format'}`);
      }
    };
    input.click();
  }

  async undoLetterboxdImport(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Undo Letterboxd Import',
      message: 'This will revert your watched entries, watchlist, favourites, lists, and profile back to the exact backup state captured right before your last Letterboxd import. Are you sure?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Undo Import',
          role: 'destructive',
          handler: () => {
            const success = this.letterboxdImport.undoImport();
            if (success) {
              this.toast.showToast('Letterboxd import successfully reverted.');
              this.cdr.markForCheck();
            } else {
              this.toast.showToast('Unable to revert import: no backup found.');
            }
          },
        },
      ],
    });
    await alert.present();
  }

  exportLetterboxdZip(): void {
    const zip = this.letterboxdExport.exportZip();
    const dateStr = CalendarDate.today();
    this.letterboxdExport.downloadBlob(zip, `letterboxd-export-${dateStr}.zip`, 'application/zip');
    this.toast.showToast('Letterboxd export archive downloaded.');
  }

  exportLetterboxdDiaryCsv(): void {
    const csv = this.letterboxdExport.exportDiaryCsv();
    const dateStr = CalendarDate.today();
    this.letterboxdExport.downloadBlob(csv, `diary-${dateStr}.csv`, 'text/csv;charset=utf-8;');
    this.toast.showToast('Letterboxd diary.csv downloaded.');
  }

  async clearWatchLog() {
    const alert = await this.alertCtrl.create({
      header: 'Clear watch log?',
      message:
        'This deletes every watched movie and TV entry, your episode progress, and the saved Letterboxd undo backup. Your watchlist and settings are kept. This cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear',
          role: 'destructive',
          handler: () => {
            this.userData.clearWatchLog();
            this.toast.showToast('Watch log cleared.');
            this.cdr.markForCheck();
          },
        },
      ],
    });
    await alert.present();
  }

  async clearAllData() {
    const alert = await this.alertCtrl.create({
      header: 'Clear all data?',
      message:
        'This deletes everything stored in this app: watched log, episode progress, watchlist, favorites, lists, profile, ' +
        'settings (including your TMDB API key), cached TMDB data and any Letterboxd import backup. ' +
        'This cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear everything',
          role: 'destructive',
          handler: async () => {
            const confirm = await this.alertCtrl.create({
              header: 'Are you sure?',
              message: 'All local data will be permanently deleted.',
              buttons: [
                { text: 'Cancel', role: 'cancel' },
                {
                  text: 'Delete all',
                  role: 'destructive',
                  handler: () => {
                    this.userData.clearAllData();
                    this.toast.showToast('All data cleared.');
                    this.cdr.markForCheck();
                  },
                },
              ],
            });
            await confirm.present();
          },
        },
      ],
    });
    await alert.present();
  }
}
