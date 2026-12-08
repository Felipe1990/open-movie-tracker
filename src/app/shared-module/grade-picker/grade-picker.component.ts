import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import {
  GRADE_ICON,
  GRADE_LABEL,
  GRADES,
  Grade,
} from '../../services/grade';

@Component({
  selector: 'app-grade-picker',
  templateUrl: './grade-picker.component.html',
  styleUrls: ['./grade-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class GradePickerComponent {
  @Input() grade: Grade | null = null;
  @Output() gradeChange = new EventEmitter<Grade | null>();

  readonly grades = GRADES;
  readonly labels = GRADE_LABEL;

  icon(grade: Grade): string {
    const name = GRADE_ICON[grade];
    return this.grade === grade ? name.replace('-outline', '') : name;
  }

  select(grade: Grade): void {
    this.gradeChange.emit(this.grade === grade ? null : grade);
  }
}
