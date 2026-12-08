import { Injectable } from '@angular/core';

export const RECENT_SEARCHES_KEY = 'mva_recent_searches';
export const MAX_RECENT_SEARCHES = 8;

/** Recently opened search queries, most recent first (localStorage). */
@Injectable({ providedIn: 'root' })
export class RecentSearchesService {
  getAll(): string[] {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
      return Array.isArray(raw)
        ? raw
            .filter((q) => typeof q === 'string' && q.trim())
            .slice(0, MAX_RECENT_SEARCHES)
        : [];
    } catch {
      return [];
    }
  }

  add(query: string): void {
    const q = (query || '').trim();
    if (!q) return;
    const rest = this.getAll().filter((x) => x.toLowerCase() !== q.toLowerCase());
    this.save([q, ...rest].slice(0, MAX_RECENT_SEARCHES));
  }

  remove(query: string): void {
    const key = (query || '').trim().toLowerCase();
    this.save(this.getAll().filter((x) => x.toLowerCase() !== key));
  }

  clear(): void {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  }

  private save(list: string[]): void {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  }
}
