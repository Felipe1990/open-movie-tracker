import { Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular';

export type ToastVariant = 'info' | 'success' | 'error';

const VARIANT_ICON: Record<ToastVariant, string | undefined> = {
  info: undefined,
  success: 'checkmark-circle',
  error: 'alert-circle',
};

/** Roughly the time to read the message aloud slowly: 2 s minimum, 6 s maximum. */
function readingTime(message: string): number {
  const words = message.trim().split(/\s+/).length;
  return Math.min(6000, Math.max(2000, words * 350));
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  constructor(private toastController: ToastController) {}

  /**
   * Brief, dismissible feedback after an action (checklist.design "Toast").
   * Pass a variant so status isn't conveyed by colour alone: success and
   * error add an icon. Duration grows with message length so it can be read.
   */
  async showToast(message: string, duration?: number, variant: ToastVariant = 'info') {
    const toast = await this.toastController.create({
      message,
      duration: duration ?? readingTime(message),
      color: 'dark',
      icon: VARIANT_ICON[variant],
      swipeGesture: 'vertical',
      cssClass: `app-toast app-toast--${variant}`,
      buttons: [
        {
          icon: 'close',
          role: 'cancel',
        },
      ],
    });
    toast.present();
  }

  async showActionToast(
    message: string,
    actionText: string,
    onAction: () => void | Promise<void>,
    duration = 4500,
    variant: ToastVariant = 'info',
  ): Promise<HTMLIonToastElement> {
    const toast = await this.toastController.create({
      message,
      duration: Math.max(duration, readingTime(message)),
      color: 'dark',
      icon: VARIANT_ICON[variant],
      swipeGesture: 'vertical',
      cssClass: `app-toast app-toast--${variant}`,
      buttons: [
        {
          text: actionText,
          role: 'action',
          handler: () => {
            try {
              const res = onAction();
              if (res instanceof Promise) {
                res.catch(() => {});
              }
            } catch {}
          },
        },
        {
          icon: 'close',
          role: 'cancel',
        },
      ],
    });
    await toast.present();
    return toast;
  }
}
