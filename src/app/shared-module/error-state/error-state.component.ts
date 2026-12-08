import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  templateUrl: './error-state.component.html',
  styleUrls: ['./error-state.component.scss'],
  standalone: false,
})
export class ErrorStateComponent {
  @Input() message = 'Couldn\'t load this. Try again.';
  @Input() retryable = true;
  @Input() icon = 'cloud-offline-outline';
  @Input() showSettingsLink = false;
  @Output() retry = new EventEmitter<void>();
}
