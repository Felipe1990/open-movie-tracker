import { TestBed } from '@angular/core/testing';
import {
  MAX_RECENT_SEARCHES,
  RECENT_SEARCHES_KEY,
  RecentSearchesService,
} from './recent-searches.service';

describe('RecentSearchesService', () => {
  let service: RecentSearchesService;

  beforeEach(() => {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
    TestBed.configureTestingModule({});
    service = TestBed.inject(RecentSearchesService);
  });

  afterEach(() => localStorage.removeItem(RECENT_SEARCHES_KEY));

  it('starts empty', () => {
    expect(service.getAll()).toEqual([]);
  });

  it('puts the newest first and dedupes case-insensitively', () => {
    service.add('Alien');
    service.add('Heat');
    service.add('alien');
    expect(service.getAll()).toEqual(['alien', 'Heat']);
  });

  it('ignores blank queries and trims', () => {
    service.add('   ');
    service.add('  Dune ');
    expect(service.getAll()).toEqual(['Dune']);
  });

  it('caps the list', () => {
    for (let i = 0; i < MAX_RECENT_SEARCHES + 3; i++) service.add('q' + i);
    const all = service.getAll();
    expect(all.length).toBe(MAX_RECENT_SEARCHES);
    expect(all[0]).toBe('q' + (MAX_RECENT_SEARCHES + 2));
  });

  it('removes one and clears all', () => {
    service.add('a');
    service.add('b');
    service.remove('A');
    expect(service.getAll()).toEqual(['b']);
    service.clear();
    expect(service.getAll()).toEqual([]);
  });

  it('survives corrupt storage', () => {
    localStorage.setItem(RECENT_SEARCHES_KEY, '{oops');
    expect(service.getAll()).toEqual([]);
  });
});
