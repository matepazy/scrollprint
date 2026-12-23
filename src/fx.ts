/** Hearts, emoji and confetti thrown over the show, plus vibration on phones that support it. */
interface Bit { x: number; y: number; vx: number; vy: number; size: number; rot: number; spin: number; born: number; life: number; draw: string; heart: boolean }

const HEART = new Path2D('M0 9C-16-2-8-12 0-5 8-12 16-2 0 9Z');
const GRAVITY = 1500;

export const buzz = (pattern: number | number[]) => void navigator.vibrate?.(pattern);

export class Effects {
  private bits: Bit[] = [];
  private raf = 0;
  private last = 0;
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** The TikTok double-tap: one big heart that pops where you tapped and floats off. */
  heart(x: number, y: number, color: string) {
    this.add([{ x, y, vx: 0, vy: -90, size: 5, rot: (Math.random() - 0.5) * 0.7, spin: 0, born: 0, life: 0.9, draw: color, heart: true }]);
  }

  /** Throws emoji, or coloured confetti when given hex colours. */
  burst(x: number, y: number, what: string[], count: number) {
    if (this.still) return;
    this.add(
      Array.from({ length: count }, () => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const v = 420 + Math.random() * 760;
        const draw = what[Math.floor(Math.random() * what.length)];
        return {
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: draw[0] === '#' ? 10 + Math.random() * 12 : 30 + Math.random() * 34,
          rot: Math.random() * 6, spin: (Math.random() - 0.5) * 9, born: 0, life: 2.4, draw, heart: false,
        };
      }),
    );
  }

  clear() {
    this.bits = [];
  }

  private add(bits: Bit[]) {
    // Capped so that frantic tapping cannot slow a phone down.
    this.bits = [...this.bits, ...bits].slice(-90);
    if (this.raf) return;
    const dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = this.canvas.clientWidth * dpr;
    this.canvas.height = this.canvas.clientHeight * dpr;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    const { ctx, canvas } = this;
    const dt = Math.min(0.04, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = canvas.width / canvas.clientWidth;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of this.bits) {
      b.born += dt;
      if (!b.heart) b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
      const c = Math.cos(b.rot) * dpr;
      const s = Math.sin(b.rot) * dpr;
      ctx.setTransform(c, s, -s, c, b.x * dpr, b.y * dpr);
      ctx.globalAlpha = Math.max(0, Math.min(1, (b.life - b.born) * 4));
      ctx.fillStyle = b.draw[0] === '#' ? b.draw : '#000';
      if (b.heart) {
        const pop = this.still ? 1 : 1 + 0.9 * Math.exp(-b.born * 9) * Math.cos(b.born * 24);
        ctx.scale(b.size * pop, b.size * pop);
        ctx.fill(HEART);
      } else if (b.draw[0] === '#') {
        // Confetti is tiny phones, like the ones that pile up in the first scene.
        ctx.beginPath();
        ctx.roundRect(-b.size / 2, -b.size * 0.85, b.size, b.size * 1.7, b.size * 0.2);
        ctx.fill();
      } else {
        ctx.font = `${b.size}px sans-serif`;
        ctx.fillText(b.draw, 0, 0);
      }
    }
    ctx.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.born < b.life && b.y < canvas.clientHeight + 80);
    if (!this.bits.length) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.raf = this.bits.length ? requestAnimationFrame(this.frame) : 0;
  };
}
