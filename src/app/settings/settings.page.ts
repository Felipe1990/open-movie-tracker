import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
} from '@angular/core';
import { AlertController, ModalController } from '@ionic/angular';
import packageJson from '../../../package.json';
import { ToastService } from '../services/toast.service';
import { AppSettings, UserDataService } from '../services/user-data.service';
import { LetterboxdImportService } from '../services/letterboxd-import.service';
import { LetterboxdExportService } from '../services/letterboxd-export.service';
import { MetadataBackfillService } from '../services/metadata-backfill.service';
import { CalendarDate } from '../services/calendar-date';
import { LetterboxdArchive } from '../services/letterboxd-archive';
import { ApiKeySheetComponent } from './api-key-sheet/api-key-sheet.component';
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
  ) {}

  get settings(): AppSettings {
    return this.userData.getSettings();
  }

  setFadeWatched(value: boolean) {
    this.userData.saveSetting('fadeWatched', value);
  }

  get apiKeyStatus(): string {
    const key = (this.settings.tmdbApiKey || '').trim();
    return key ? `Using your key ••••${key.slice(-4)}` : 'Using the bundled key';
  }

  async editTmdbApiKey() {
    const modal = await this.modalCtrl.create({
      component: ApiKeySheetComponent,
      breakpoints: [0, 1],
      initialBreakpoint: 1,
    });
    await modal.present();
    await modal.onWillDismiss();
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
    const fileName = `open-movie-tracker-backup-${dateStr}.json`;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.toast.showToast(`Backup saved as ${fileName}`, undefined, 'success');
  }

  async importData() {
    const alert = await this.alertCtrl.create({
      header: 'Restore backup',
      message:
        'Choose a .json backup exported from this app. "Merge" adds it to your current data; "Replace all data" deletes your current data first.',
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
        this.toast.showToast(result.message, undefined, result.success ? 'success' : 'error');
        if (result.success) {
          this.cdr.markForCheck();
        }
      };
      reader.onerror = () => {
        this.toast.showToast('Couldn\'t read that file. Choose a .json backup exported from this app.', undefined, 'error');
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
          this.toast.showToast('No Letterboxd CSV files found. Choose the ZIP you downloaded from Letterboxd.', undefined, 'error');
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
        this.toast.showToast(`Couldn't read that file: ${err?.message || 'invalid format'}. Choose the ZIP or CSV from Letterboxd.`, undefined, 'error');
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
              this.toast.showToast('Letterboxd import undone', undefined, 'success');
              this.cdr.markForCheck();
            } else {
              this.toast.showToast('Nothing to undo: no pre-import backup was found.', undefined, 'error');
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
    this.toast.showToast(`Saved letterboxd-export-${dateStr}.zip`, undefined, 'success');
  }

  exportLetterboxdDiaryCsv(): void {
    const csv = this.letterboxdExport.exportDiaryCsv();
    const dateStr = CalendarDate.today();
    this.letterboxdExport.downloadBlob(csv, `diary-${dateStr}.csv`, 'text/csv;charset=utf-8;');
    this.toast.showToast(`Saved diary-${dateStr}.csv`, undefined, 'success');
  }

  async clearWatchLog() {
    const count = this.userData.getWatchedCount();
    const entries = `${count} watched ${count === 1 ? 'entry' : 'entries'}`;
    const alert = await this.alertCtrl.create({
      header: 'Clear watch log?',
      message:
        `Removes all ${entries}, your episode progress and the Letterboxd undo backup. ` +
        'Your watchlist and settings are kept. This can\'t be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear watch log',
          role: 'destructive',
          handler: () => {
            this.userData.clearWatchLog();
            this.toast.showToast('Watch log cleared', undefined, 'success');
            this.cdr.markForCheck();
          },
        },
      ],
    });
    await alert.present();
  }

  async clearAllData() {
    const watched = this.userData.getWatchedCount();
    const watchlist = this.userData.getWatchlist().length;
    const alert = await this.alertCtrl.create({
      header: 'Clear all data?',
      message:
        `Removes ${watched} watched ${watched === 1 ? 'entry' : 'entries'}, ${watchlist} watchlist ` +
        `${watchlist === 1 ? 'title' : 'titles'}, episode progress, all settings (including your TMDB API key), ` +
        'cached TMDB data and any Letterboxd import backup. Export a backup first if you might want this back. ' +
        'This can\'t be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear all data',
          role: 'destructive',
          handler: () => {
            this.userData.clearAllData();
            this.toast.showToast('All data cleared', undefined, 'success');
            this.cdr.markForCheck();
          },
        },
      ],
    });
    await alert.present();
  }
}
