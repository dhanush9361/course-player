import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  inject,
  viewChildren,
} from '@angular/core';

const TICKS = 48;
const CORNERS = 3; // triangle
const STRENGTH = 0.14;

@Component({
  selector: 'app-plan-loader',
  template: `
    <div role="status" aria-label="Loading plans" class="overlay">
      <svg aria-hidden="true" viewBox="-64 -64 128 128">
        @for (tick of ticks; track tick) {
          <line #line />
        }
      </svg>
    </div>
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #fff;
    }
    svg { width: 128px; height: 128px; }
    line { stroke-width: 3; stroke-linecap: round; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanLoader {
  protected readonly ticks = Array.from({ length: TICKS }, (_, i) => i);
  private readonly lines = viewChildren<ElementRef<SVGLineElement>>('line');
  private readonly zone = inject(NgZone);
  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
    afterNextRender(() => this.zone.runOutsideAngular(() => this.start()));
  }

  private start(): void {
    const lines = this.lines().map((ref) => ref.nativeElement);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = (now: number) => {
      const head = (still ? 0 : now) / 1300;

      lines.forEach((line, i) => {
        const angle = (i / TICKS) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const radius = 40 * (1 + STRENGTH * Math.cos(CORNERS * (angle + Math.PI / 2)));

        // two waves of light chasing each other
        const behind = (((head - i / TICKS) * 2) % 1 + 1) % 1;
        const glow = (1 - behind) ** 3;
        const half = 2 + glow * 6;

        line.setAttribute('x1', `${cos * (radius - half)}`);
        line.setAttribute('y1', `${sin * (radius - half)}`);
        line.setAttribute('x2', `${cos * (radius + half)}`);
        line.setAttribute('y2', `${sin * (radius + half)}`);
        line.setAttribute('stroke', glow > 0.6 ? '#086674' : '#12abc0');
        line.setAttribute('opacity', `${0.2 + glow * 0.8}`);
      });

      if (!still) {
        this.frame = requestAnimationFrame(draw);
      }
    };

    this.frame = requestAnimationFrame(draw);
  }
}