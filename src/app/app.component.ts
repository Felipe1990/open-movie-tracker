import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { ToastService } from './services/toast.service';
import { UserDataService } from './services/user-data.service';

export function applyTheme(theme: 'system' | 'light' | 'dark'): void {
  const isLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.classList.toggle('light', isLight);
  document.body.classList.toggle('light', isLight);
}

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit, OnDestroy {
  private routeSub = Subscription.EMPTY;
  private writeFailSub = Subscription.EMPTY;

  constructor(
    private userData: UserDataService,
    private router: Router,
    private toast: ToastService,
  ) {
    const settings = this.userData.getSettings();
    applyTheme(settings.theme);
  }

  ngOnInit(): void {
    this.routeSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        requestAnimationFrame(() => {
          const content = document.querySelector('ion-content') as any;
          if (content?.scrollToTop) {
            content.scrollToTop(0);
          }
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        });
      });

    this.writeFailSub = this.userData.lastWriteFailed$.subscribe(() => {
      this.toast.showToast('Couldn\'t save: your device storage is full.', 4000);
    });
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
    this.writeFailSub.unsubscribe();
  }
}
