import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { BackfillProgress, MetadataBackfillService } from '../../services/metadata-backfill.service';

@Component({
  selector: 'app-enrichment-bar',
  templateUrl: './enrichment-bar.component.html',
  styleUrls: ['./enrichment-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class EnrichmentBarComponent implements OnInit, OnDestroy {
  progress: BackfillProgress | null = null;
  private sub?: Subscription;

  constructor(
    private metadataBackfill: MetadataBackfillService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.sub = this.metadataBackfill.getProgress().subscribe((p) => {
      this.progress = p;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get invalidKey(): boolean {
    return this.progress?.stoppedReason === 'invalid-key';
  }

  get remaining(): number {
    return this.progress ? Math.max(0, this.progress.total - this.progress.completed) : 0;
  }

  get visible(): boolean {
    const p = this.progress;
    if (!p) return false;
    return this.invalidKey || p.isRunning || p.isPaused || this.remaining > 0;
  }

  get percent(): number {
    if (!this.progress || !this.progress.total) return 0;
    return Math.min(100, Math.round((this.progress.completed / this.progress.total) * 100));
  }

  get message(): string {
    const n = this.remaining;
    const titles = `${n} ${n === 1 ? 'title' : 'titles'}`;
    if (this.progress?.isPaused) {
      return `Paused. Genre and cast details for ${titles} are still missing, so some stats are incomplete.`;
    }
    if (this.progress?.isRunning) {
      return `Getting genre and cast details for ${titles}… Your stats will fill in as this finishes.`;
    }
    return `Genre and cast details for ${titles} could not be loaded, so some stats are incomplete.`;
  }

  resume(): void {
    this.metadataBackfill.refreshStats(true);
  }
}
