import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CrowdDeltaItem } from '../../services/user-data.service';
import { GRADE_ICON, GRADE_LABEL, Grade, ratingToGrade } from '../../services/grade';

@Component({
  selector: 'app-diverging-crowd',
  templateUrl: './diverging-crowd.component.html',
  styleUrls: ['./diverging-crowd.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class DivergingCrowdComponent {
  @Input() highestAboveCrowd: CrowdDeltaItem[] = [];
  @Input() highestBelowCrowd: CrowdDeltaItem[] = [];
  @Input() crowdDeltaAverage: number | null = null;
  @Input() contrarianScore: number | null = null;
  @Input() generosityScore: number | null = null;

  activeDirection: 'all' | 'above' | 'below' = 'all';

  gradeOf(item: CrowdDeltaItem): Grade | null {
    return ratingToGrade(item.userRating);
  }

  gradeLabel(item: CrowdDeltaItem): string {
    const g = this.gradeOf(item);
    return g ? GRADE_LABEL[g] : '—';
  }

  gradeIcon(item: CrowdDeltaItem): string {
    const g = this.gradeOf(item);
    return g ? GRADE_ICON[g] : 'remove-outline';
  }

  get biasLabel(): string | null {
    if (this.generosityScore === null) return null;
    if (this.generosityScore > 0) return 'Kinder than the crowd';
    if (this.generosityScore < 0) return 'Tougher than the crowd';
    return 'In line with the crowd';
  }

  get hasData(): boolean {
    return (this.highestAboveCrowd?.length || 0) > 0 || (this.highestBelowCrowd?.length || 0) > 0;
  }
}
