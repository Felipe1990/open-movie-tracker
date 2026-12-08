import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { App } from '@capacitor/app';
import { Observable, catchError, from, map, of, switchMap, timeout } from 'rxjs';
import packageJson from '../../../package.json';

/** Only release pages of this fork may be opened from the update prompt. */
export const RELEASE_URL_PREFIX = 'https://github.com/Felipe1990/open-movie-tracker/';

export function isTrustedReleaseUrl(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith(RELEASE_URL_PREFIX);
}

export interface UpdateInfo {
  latestVersion: string;
  currentVersion: string;
  releaseUrl: string;
  releaseNotes: string;
}

@Injectable({ providedIn: 'root' })
export class UpdateService {
  private readonly owner = 'Felipe1990';
  private readonly repo = 'open-movie-tracker';

  constructor(private http: HttpClient) {}

  checkForUpdate(): Observable<UpdateInfo | null> {
    const headers = new HttpHeaders({
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    });

    return from(this.getCurrentVersion()).pipe(
      switchMap((currentVersion) =>
        this.http
          .get<any>(
            `https://api.github.com/repos/${this.owner}/${this.repo}/releases/latest`,
            { headers },
          )
          .pipe(
            timeout(15000),
            catchError((err) => {
              // 404: no release published yet, so there is nothing newer.
              if (err instanceof HttpErrorResponse && err.status === 404) {
                return of(null);
              }
              throw err;
            }),
            map((release) => {
              if (!release) {
                return null;
              }
              const latestVersion = this.normalizeVersion(
                release?.tag_name || '',
              );
              const current = this.normalizeVersion(currentVersion);
              if (
                !latestVersion ||
                this.compareVersions(latestVersion, current) <= 0
              ) {
                return null;
              }
              return {
                latestVersion,
                currentVersion: current,
                releaseUrl: isTrustedReleaseUrl(release?.html_url)
                  ? release.html_url
                  : `${RELEASE_URL_PREFIX}releases`,
                releaseNotes: release?.body || '',
              } as UpdateInfo;
            }),
          ),
      ),
    );
  }

  private async getCurrentVersion(): Promise<string> {
    try {
      const info = await App.getInfo();
      return info.version || packageJson.version;
    } catch {
      return packageJson.version;
    }
  }

  private normalizeVersion(version: string): string {
    return (version || '').trim().replace(/^v/i, '');
  }

  private compareVersions(a: string, b: string): number {
    const parse = (value: string): number[] => {
      const core = value.split('-')[0];
      return core.split('.').map((part) => Number.parseInt(part, 10) || 0);
    };

    const pa = parse(a);
    const pb = parse(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i += 1) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) {
        return 1;
      }
      if (va < vb) {
        return -1;
      }
    }
    return 0;
  }
}
