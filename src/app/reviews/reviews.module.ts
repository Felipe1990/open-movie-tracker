import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { SharedModuleModule } from '../shared-module/shared-module.module';
import { ReviewsPageRoutingModule } from './reviews-routing.module';
import { ReviewsPage } from './reviews.page';

@NgModule({
  declarations: [ReviewsPage],
  imports: [CommonModule, IonicModule, SharedModuleModule, ReviewsPageRoutingModule],
})
export class ReviewsPageModule {}
