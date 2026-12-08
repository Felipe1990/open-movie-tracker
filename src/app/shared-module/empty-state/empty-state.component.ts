import { booleanAttribute, Component, EventEmitter, Input, Output } from '@angular/core';

/**
 * Shared empty state (checklist.design "Empty state"): contextual icon,
 * plain-language heading, short description and one primary action.
 *
 * - Zero state (nothing created yet): heading names what's missing,
 *   action creates the first item.
 * - No-results state (search/filter): action resets or broadens it.
 * - Load failures use <app-error-state>, never this component.
 */
@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrls: ['./empty-state.component.scss'],
  standalone: false,
})
export class EmptyStateComponent {
  @Input() icon = 'film-outline';
  @Input({ required: true }) heading = '';
  @Input() description = '';
  /** Label of the primary action; no button when empty. */
  @Input() actionLabel = '';
  @Input() actionIcon = '';
  /** Router link for the action; when unset, (action) is emitted instead. */
  @Input() actionLink: string | any[] | null = null;
  @Input() actionQueryParams: Record<string, string> | null = null;
  /** Render without the card background (e.g. inside an existing card). */
  @Input({ transform: booleanAttribute }) plain = false;
  @Output() action = new EventEmitter<void>();
}
