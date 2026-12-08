import { Injectable } from '@angular/core';
import { zipSync, strToU8 } from 'fflate';
import { CsvParser } from './csv-parser';
import { CalendarDate } from './calendar-date';
import { UserDataService, WatchedEntry, WatchlistEntry } from './user-data.service';

@Injectable({
  providedIn: 'root',
})
export class LetterboxdExportService {
  constructor(private userData: UserDataService) {}

  /** Rating as Letterboxd text ("4.0"), or an empty cell when there is none. */
  private static formatRating(rating: number | null | undefined): string {
    return typeof rating === 'number' && Number.isFinite(rating) ? rating.toFixed(1) : '';
  }

  /**
   * The app stores sourceKey as the Letterboxd URI plus an internal suffix
   * (e.g. "https://boxd.it/abc#diary:2024-01-01"). Only real Letterboxd URLs are exported.
   */
  private static toLetterboxdUri(sourceKey: string | null | undefined): string {
    if (!sourceKey) return '';
    const uri = sourceKey.split('#')[0].trim();
    return /^https:\/\/(boxd\.it|letterboxd\.com)\//.test(uri) ? uri : '';
  }

  public exportDiaryCsv(): string {
    const entries = this.userData.getWatchedList().filter((e) => !e.dateUnknown && e.watchedAt);
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'];

    const rows = entries.map((e) => {
      const watchedDate = CalendarDate.toDateString(e.watchedAt) || '';
      const year = e.release_date ? e.release_date.substring(0, 4) : '';
      return {
        Date: watchedDate,
        Name: e.title,
        Year: year,
        'Letterboxd URI': LetterboxdExportService.toLetterboxdUri(e.sourceKey),
        Rating: LetterboxdExportService.formatRating(e.rating),
        Rewatch: e.rewatch ? 'Yes' : 'No',
        Tags: (e.tags || []).join(', '),
        'Watched Date': watchedDate,
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportRatingsCsv(): string {
    const entries = this.userData.getWatchedList().filter((e) => e.rating != null);
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'];

    const rows = entries.map((e) => {
      const date = e.dateUnknown ? '' : CalendarDate.toDateString(e.watchedAt) || '';
      const year = e.release_date ? e.release_date.substring(0, 4) : '';
      return {
        Date: date,
        Name: e.title,
        Year: year,
        'Letterboxd URI': LetterboxdExportService.toLetterboxdUri(e.sourceKey),
        Rating: LetterboxdExportService.formatRating(e.rating),
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportReviewsCsv(): string {
    const entries = this.userData.getWatchedList().filter((e) => e.review && e.review.trim().length > 0);
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Review', 'Tags', 'Watched Date'];

    const rows = entries.map((e) => {
      const watchedDate = CalendarDate.toDateString(e.watchedAt) || '';
      const logDate = watchedDate;
      const year = e.release_date ? e.release_date.substring(0, 4) : '';
      return {
        Date: logDate,
        Name: e.title,
        Year: year,
        'Letterboxd URI': LetterboxdExportService.toLetterboxdUri(e.sourceKey),
        Rating: LetterboxdExportService.formatRating(e.rating),
        Rewatch: e.rewatch ? 'Yes' : 'No',
        Review: e.review,
        Tags: (e.tags || []).join(', '),
        'Watched Date': e.dateUnknown ? '' : watchedDate,
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportWatchlistCsv(): string {
    const watchlist = this.userData.getWatchlist();
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI'];

    const rows = watchlist.map((item) => {
      const date = CalendarDate.toDateString(item.addedAt) || '';
      const year = item.release_date ? item.release_date.substring(0, 4) : '';
      return {
        Date: date,
        Name: item.title,
        Year: year,
        'Letterboxd URI': '',
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportLikesCsv(): string {
    const entries = this.userData.getWatchedList().filter((e) => e.liked);
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI'];

    const rows = entries.map((e) => {
      const date = e.dateUnknown ? '' : CalendarDate.toDateString(e.watchedAt) || '';
      const year = e.release_date ? e.release_date.substring(0, 4) : '';
      return {
        Date: date,
        Name: e.title,
        Year: year,
        'Letterboxd URI': LetterboxdExportService.toLetterboxdUri(e.sourceKey),
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportWatchedCsv(): string {
    const entries = this.userData.getWatchedList();
    const headers = ['Date', 'Name', 'Year', 'Letterboxd URI'];

    const rows = entries.map((e) => {
      const date = e.dateUnknown ? '' : CalendarDate.toDateString(e.watchedAt) || '';
      const year = e.release_date ? e.release_date.substring(0, 4) : '';
      return {
        Date: date,
        Name: e.title,
        Year: year,
        'Letterboxd URI': LetterboxdExportService.toLetterboxdUri(e.sourceKey),
      };
    });

    return CsvParser.stringify(headers, rows);
  }

  public exportZip(): Uint8Array {
    const diaryCsv = this.exportDiaryCsv();
    const ratingsCsv = this.exportRatingsCsv();
    const reviewsCsv = this.exportReviewsCsv();
    const watchlistCsv = this.exportWatchlistCsv();
    const likesCsv = this.exportLikesCsv();
    const watchedCsv = this.exportWatchedCsv();

    return zipSync({
      'diary.csv': strToU8(diaryCsv),
      'ratings.csv': strToU8(ratingsCsv),
      'reviews.csv': strToU8(reviewsCsv),
      'watchlist.csv': strToU8(watchlistCsv),
      'watched.csv': strToU8(watchedCsv),
      'likes/films.csv': strToU8(likesCsv),
    });
  }

  public downloadBlob(data: any, filename: string, mimeType: string): void {
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
