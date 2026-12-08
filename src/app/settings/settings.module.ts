import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { SettingsPageRoutingModule } from './settings-routing.module';
import { SettingsPage } from './settings.page';
import { LetterboxdImportModalComponent } from './letterboxd-import-modal/letterboxd-import-modal.component';
import { ApiKeySheetComponent } from './api-key-sheet/api-key-sheet.component';

@NgModule({
  declarations: [SettingsPage, LetterboxdImportModalComponent, ApiKeySheetComponent],
  imports: [CommonModule, FormsModule, IonicModule, SettingsPageRoutingModule],
})
export class SettingsPageModule {}
