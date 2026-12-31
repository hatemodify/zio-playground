import { paint, shadow, sprite, ToySky } from './toyCanvas.ts';

const WIDTH = 960;
const HEIGHT = 540;
const GROUND = 425;
const HERO_X = 190;
const FINISH = 1200;

type Phase = 'ready' | 'running' | 'paused' | 'won' | 'lost';
type Obstacle = { id: number; x: number; kind: 'stump' | 'branch'; passed: boolean };
type Treat = { id: number; x: number; y: number; taken: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
export type CookieRunnerEvent = 'treat' | 'hit' | 'stage' | 'won' | 'lost';
export type CookieRunnerStats = { phase: Phase; distance: number; finish: number; score: number; hearts: number; treats: number; stage: number; fps: number };

export function obstacleIsDangerous(kind: Obstacle['kind'], jumpHeight: number, sliding: boolean): boolean {
  return kind === 'stump' ? jumpHeight > -64 : !sliding;
}

export class CookieRunner {
  private ctx: CanvasRenderingContext2D;
  private phase: Phase = 'ready';
  private distance = 0;
  private score = 0;
  private hearts = 3;
  private treats = 0;
  private jumpY = 0;
  private velocityY = 0;
  private slidingUntil = 0;
  private invulnerableUntil = 0;
  private obstacles: Obstacle[] = [];
  private treatsOnRoad: Treat[] = [];
  private sparks: Spark[] = [];
  private spawnIn = .55;
  private id = 0;
  private lastTick = 0;
  private frames = 0;
  private fpsStart = 0;
  private fps = 0;
  private lastStage = 1;
  private onEvent?: (event: CookieRunnerEvent) => void;
  private jumpOnly = false;
  private sky = new ToySky();
  private grove = [sprite('sugar'), sprite('tree', 'items'), sprite('spruce', 'items'), sprite('bush', 'items')];
  private biscuit = sprite('biscuit');
  private star = sprite('sunstar');
  private stump = sprite('log');
  private branch = sprite('candy');
  private stride = Array.from({ length: 6 }, (_, i) => sprite('run' + i));
  private leap = sprite('run7');
  private duck = sprite('duck');
  private obstacleCount = 0;
  private scroll = 0;

  constructor(canvas: HTMLCanvasElement, onEvent?: (event: CookieRunnerEvent) => void) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('게임 화면을 열 수 없습니다.');
    this.ctx = context;
    this.onEvent = onEvent;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
  }

  get stats(): CookieRunnerStats {
    return { phase: this.phase, distance: Math.min(FINISH, Math.floor(this.distance)), finish: FINISH, score: this.score, hearts: this.hearts, treats: this.treats, stage: Math.min(3, Math.floor(this.distance / 400) + 1), fps: this.fps };
  }

  setJumpOnly(value: boolean) { this.jumpOnly = value; }

  reset() {
    this.phase = 'ready'; this.distance = 0; this.score = 0; this.hearts = 3; this.treats = 0;
    this.jumpY = 0; this.velocityY = 0; this.slidingUntil = 0; this.invulnerableUntil = 0;
    this.obstacles = []; this.treatsOnRoad = []; this.sparks = []; this.spawnIn = .55;
    this.obstacleCount = 0; this.scroll = 0;
    this.id = 0; this.lastTick = 0; this.lastStage = 1;
  }
  start() { this.reset(); this.phase = 'running'; }
  pause() { if (this.phase === 'running') this.phase = 'paused'; }
  resume() { if (this.phase === 'paused') { this.phase = 'running'; this.lastTick = 0; } }
  jump() {
    if (this.phase !== 'running' || this.jumpY !== 0 || this.velocityY !== 0) return false;
    this.slidingUntil = 0;
    this.velocityY = -760;
    this.burst(HERO_X - 10, GROUND - 12, '#fff1a3', 9);
    return true;
  }
  slide(now: number) {
    if (this.phase !== 'running' || this.jumpY < 0) return false;
    this.slidingUntil = Math.max(this.slidingUntil, now + 650);
    return true;
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count;
      this.sparks.push({ x, y, vx: Math.cos(angle) * (60 + Math.random() * 100), vy: Math.sin(angle) * (60 + Math.random() * 100), life: .55, color });
    }
  }

  private spawn(stage: number) {
    const x = WIDTH + 70;
    // Count obstacles independently from the three stars placed around each one.
    const kind = !this.jumpOnly && this.obstacleCount % (stage === 1 ? 4 : 3) === 2 ? 'branch' : 'stump';
    this.obstacleCount++;
    this.obstacles.push({ id: ++this.id, x, kind, passed: false });
    for (let i = -1; i <= 1; i++) {
      const y = kind === 'stump' ? GROUND - 190 + Math.abs(i) * 20 : GROUND - 32;
      this.treatsOnRoad.push({ id: ++this.id, x: x + i * 58, y, taken: false });
    }
  }

  draw(now: number) {
    const dt = this.lastTick ? Math.min((now - this.lastTick) / 1000, .05) : 0;
    this.lastTick = now;
    this.frames++;
    if (!this.fpsStart) this.fpsStart = now;
    if (now - this.fpsStart >= 1000) { this.fps = Math.round(this.frames * 1000 / (now - this.fpsStart)); this.frames = 0; this.fpsStart = now; }
    if (this.phase === 'running') this.update(dt, now);
    this.paint(now);
  }

  private update(dt: number, now: number) {
    const stage = this.stats.stage;
    const speed = 285 + (stage - 1) * 40;
    this.scroll += speed * dt;
    this.distance += dt * (26 + (stage - 1) * 5);
    if (stage > this.lastStage) { this.lastStage = stage; this.onEvent?.('stage'); }
    this.velocityY += 1850 * dt;
    this.jumpY = Math.min(0, this.jumpY + this.velocityY * dt);
    if (this.jumpY === 0) this.velocityY = 0;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.distance < FINISH - 95) {
      this.spawn(stage);
      this.spawnIn = Math.max(1.7, 2.6 - (stage - 1) * .4) + Math.random() * .4;
    }
    for (const obstacle of this.obstacles) {
      obstacle.x -= speed * dt;
      if (obstacle.passed || Math.abs(obstacle.x - HERO_X) >= 37) continue;
      obstacle.passed = true;
      if (obstacleIsDangerous(obstacle.kind, this.jumpY, now < this.slidingUntil)) {
        if (now >= this.invulnerableUntil) {
          this.hearts--; this.invulnerableUntil = now + 1400;
          this.burst(HERO_X, GROUND - 65 + this.jumpY, '#fff1af', 18);
          this.onEvent?.('hit');
        }
      } else { this.score += 10; this.burst(obstacle.x, GROUND - 82, '#b4f9dc', 5); }
    }
    for (const treat of this.treatsOnRoad) {
      treat.x -= speed * dt;
      if (treat.taken || Math.abs(treat.x - HERO_X) > 38 || Math.abs(treat.y - (GROUND - 76 + this.jumpY)) > 62) continue;
      treat.taken = true; this.treats++; this.score += 25;
      this.burst(treat.x, treat.y, '#ffcf49', 8); this.onEvent?.('treat');
    }
    this.obstacles = this.obstacles.filter(item => item.x > -80);
    this.treatsOnRoad = this.treatsOnRoad.filter(item => item.x > -60 && !item.taken);
    for (const spark of this.sparks) { spark.x += spark.vx * dt; spark.y += spark.vy * dt; spark.vy += 190 * dt; spark.life -= dt; }
    this.sparks = this.sparks.filter(item => item.life > 0);
    if (this.hearts <= 0) { this.phase = 'lost'; this.onEvent?.('lost'); }
    else if (this.distance >= FINISH) { this.distance = FINISH; this.phase = 'won'; this.score += this.hearts * 100; this.onEvent?.('won'); }
  }

  private paint(now: number) {
    const ctx = this.ctx;
    const stage = this.stats.stage;
    this.sky.draw(ctx, WIDTH, GROUND - 24, stage, this.distance * .32);
    ctx.fillStyle = '#a0d563';
    ctx.fillRect(0, GROUND - 32, WIDTH, HEIGHT - GROUND + 32);
    // Each layer wraps after a full sequence, so individual trees never change mid-scroll.
    const order = [1, 3, 0, 2, 1, 0, 3, 2];
    for (let i = 0; i < order.length; i++) {
      const type = order[(i + stage) % order.length];
      const x = (i * 195 + 1560 - (this.scroll * .22) % 1560) % 1560 - 110;
      const height = [196, 228, 282, 121][type];
      paint(ctx, this.grove[type], x, GROUND - 9 - height / 2, type === 0 ? height * 1.41 : height, height);
    }
    for (let i = 0; i < 7; i++) {
      paint(ctx, this.biscuit, i * 204 - this.scroll % 204 + 102, GROUND + 47, 206, 145);
    }
    if (this.phase === 'ready') {
      this.drawObstacle(ctx, 485, 'stump');
      this.drawObstacle(ctx, 802, 'branch');
      for (const dx of [-58, 0, 58]) {
        this.drawTreat(ctx, 485 + dx, GROUND - 190 + Math.abs(dx) * .35);
        this.drawTreat(ctx, 802 + dx, GROUND - 32);
      }
    }
    for (const treat of this.treatsOnRoad) this.drawTreat(ctx, treat.x, treat.y + Math.sin(now / 220 + treat.id) * 4);
    for (const item of this.obstacles) this.drawObstacle(ctx, item.x, item.kind);
    this.hero(ctx, now);
    for (const spark of this.sparks) {
      ctx.globalAlpha = Math.max(0, spark.life / .55);
      ctx.fillStyle = spark.color;
      ctx.beginPath(); ctx.arc(spark.x, spark.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawTreat(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.shadowColor = '#ffc331';
    ctx.shadowBlur = 10;
    paint(ctx, this.star, x, y, 48, 48);
    ctx.shadowBlur = 0;
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, x: number, kind: Obstacle['kind']) {
    const low = kind === 'stump';
    shadow(ctx, x, GROUND + 3, 84);
    if (low) paint(ctx, this.stump, x, GROUND - 32, 88, 77);
    else paint(ctx, this.branch, x, GROUND - 119, 131, 69);
    // An arrow follows the obstacle until it reaches the player.
    if (x < HERO_X + 30) return;
    const y = GROUND - (low ? 105 : 191);
    ctx.fillStyle = low ? '#167c77' : '#97448b';
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    const dy = low ? -1 : 1;
    ctx.moveTo(x, y - dy * 12); ctx.lineTo(x, y + dy * 12);
    ctx.moveTo(x - 11, y); ctx.lineTo(x, y + dy * 12); ctx.lineTo(x + 11, y);
    ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }

  private hero(ctx: CanvasRenderingContext2D, now: number) {
    const sliding = now < this.slidingUntil && this.jumpY === 0;
    const y = GROUND + this.jumpY;
    shadow(ctx, HERO_X, GROUND + 4, 102 + this.jumpY * .24);
    ctx.globalAlpha = this.invulnerableUntil > now && Math.floor(now / 90) % 2 ? .43 : 1;
    if (sliding) paint(ctx, this.duck, HERO_X, y - 36, 133, 85);
    else {
      const frame = Math.floor(this.scroll / 19) % this.stride.length;
      paint(ctx, this.jumpY < 0 ? this.leap : this.stride[frame], HERO_X, y - 77, 134, 182);
    }
    ctx.globalAlpha = 1;
  }
}
