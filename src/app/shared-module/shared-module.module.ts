import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { ErrorStateComponent } from './error-state/error-state.component';
import { GradePickerComponent } from './grade-picker/grade-picker.component';
import { ImageViewerComponent } from './image-viewer/image-viewer.component';
import { ListCardComponent } from './list-card/list-card.component';
import { LogSheetComponent } from './log-sheet/log-sheet.component';
import { MediaCarouselComponent } from './media-carousel/media-carousel.component';
import { OfflineBannerComponent } from './offline-banner/offline-banner.component';
import { SafeUrlPipe } from './pipes/safe-url.pipe';
import { PosterCardComponent } from './poster-card/poster-card.component';
import { QuickLogModalComponent } from './quick-log-modal/quick-log-modal.component';
import { SkeletonCardComponent } from './skeleton-card/skeleton-card.component';

const COMPONENTS = [
  PosterCardComponent,
  ListCardComponent,
  LogSheetComponent,
  QuickLogModalComponent,
  GradePickerComponent,
  MediaCarouselComponent,
  SkeletonCardComponent,
  OfflineBannerComponent,
  ErrorStateComponent,
  SafeUrlPipe,
];

@NgModule({
  declarations: [...COMPONENTS, ImageViewerComponent],
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  exports: [...COMPONENTS, RouterModule],
})
export class SharedModuleModule {}

export { LogSheetService } from './log-sheet/log-sheet.service';
export { QuickLogService } from './quick-log-modal/quick-log.service';
