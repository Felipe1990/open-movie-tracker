import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { GRADES, GRADE_ICON, GRADE_LABEL, Grade } from '../../services/grade';

interface GradeRow {
  grade: Grade;
  label: string;
  icon: string;
  count: number;
  percent: number;
  widthPercent: number;
  isPeak: boolean;
}

@Component({
  selector: 'app-ratings-histogram',
  templateUrl: './ratings-histogram.component.html',
  styleUrls: ['./ratings-histogram.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class RatingsHistogramComponent {
  @Input() gradeCounts: Record<Grade, number> = { like: 0, meh: 0, dislike: 0 };
  @Input() selectedYear?: string | number;

  get total(): number {
    return GRADES.reduce((sum, g) => sum + (this.gradeCounts?.[g] || 0), 0);
  }

  get rows(): GradeRow[] {
    const total = this.total;
    const max = Math.max(...GRADES.map((g) => this.gradeCounts?.[g] || 0), 0);
    return GRADES.map((grade) => {
      const count = this.gradeCounts?.[grade] || 0;
      return {
        grade,
        label: GRADE_LABEL[grade],
        icon: GRADE_ICON[grade],
        count,
        percent: total > 0 ? Math.round((100 * count) / total) : 0,
        widthPercent: max > 0 && count > 0 ? Math.max(4, (count / max) * 100) : 0,
        isPeak: max > 0 && count === max,
      };
    });
  }

  get peakLabel(): string | null {
    const peak = this.rows.find((r) => r.isPeak);
    return peak ? `${peak.label} (${peak.count})` : null;
  }
}
