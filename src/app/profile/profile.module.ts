import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { ProfilePageRoutingModule } from './profile-routing.module';
import { SharedModuleModule } from '../shared-module/shared-module.module';

import { ProfilePage } from './profile.page';
import { RatingsHistogramComponent } from './components/ratings-histogram.component';
import { WatchVelocityComponent } from './components/watch-velocity.component';
import { PeopleCarouselComponent } from './components/people-carousel.component';
import { PeopleModalComponent } from './components/people-modal.component';
import { EnrichmentBarComponent } from './components/enrichment-bar.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    ProfilePageRoutingModule,
    SharedModuleModule,
  ],
  declarations: [
    ProfilePage,
    RatingsHistogramComponent,
    WatchVelocityComponent,
    PeopleCarouselComponent,
    PeopleModalComponent,
    EnrichmentBarComponent,
  ],
})
export class ProfilePageModule {}
