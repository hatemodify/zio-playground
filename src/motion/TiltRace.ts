import { paint, shadow, sprite, ToySky } from './toyCanvas.ts';

const WIDTH = 800;
const HEIGHT = 480;
const HORIZON = 112;
const ROAD_BOTTOM = 480;
const FINISH_METERS = 1800;
const LANES = [-0.68, 0, 0.68] as const;
const LANE_CHANGE_MS = 260;

type Traffic = { id: number; lane: number; depth: number; kind: 'car' | 'coin'; color: 'red' | 'green'; checked: boolean; collected: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
export type RacePhase = 'ready' | 'running' | 'paused' | 'won' | 'lost';
export type RaceEvent = 'hit' | 'coin' | 'stage' | 'won' | 'lost';
export type RaceStats = { phase: RacePhase; distance: number; finish: number; score: number; hearts: number; stage: number; speed: number; coins: number; fps: number; lane: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const roadHalf = (y: number) => 95 + (y - HORIZON) / (ROAD_BOTTOM - HORIZON) * 235;
const roadCenter = (y: number, distance: number) => WIDTH / 2 + Math.sin(distance / 340 + (HEIGHT - y) / 280) * (y - HORIZON) * 0.075;

export class TiltRace {
  private ctx: CanvasRenderingContext2D;
  private sky = new ToySky();
  private sprites = { blue: sprite('speedy'), red: sprite('cherry'), green: sprite('kiwi'), coin: sprite('sunstar') };
  private village = sprite('gates');
  private scenery = [
    { art: sprite('tree', 'items'), base: .42, width: 1 },
    { art: sprite('bush', 'items'), base: .21, width: 1 },
    { art: sprite('spruce', 'items'), base: .41, width: 1 },
    { art: sprite('flower', 'items'), base: .14, width: .48 },
  ];
  private phase: RacePhase = 'ready';
  private distance = 0;
  private score = 0;
  private hearts = 3;
  private coins = 0;
  private targetLane = 1;
  private carPosition = 0;
  private laneStartPosition = 0;
  private laneChangeStartedAt = 0;
  private speed = 0;
  private impactUntil = 0;
  private traffic: Traffic[] = [];
  private sparks: Spark[] = [];
  private nextSpawn = 0;
  private objectId = 0;
  private invulnerableUntil = 0;
  private lastTick = 0;
  private frameCount = 0;
  private fpsStart = 0;
  private fps = 0;
  private lastStage = 1;
  private onEvent?: (event: RaceEvent) => void;
  private pendingPoseCapture: number | null = null;
  private poseLatencies: number[] = [];
  poseLatencyMs: number | null = null;

  constructor(canvas: HTMLCanvasElement, onEvent?: (event: RaceEvent) => void) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('레이싱 화면을 준비할 수 없습니다.');
    this.ctx = ctx;
    this.onEvent = onEvent;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
  }

  get stats(): RaceStats {
    const stage = Math.min(3, Math.floor(this.distance / 600) + 1);
    return { phase: this.phase, distance: Math.floor(this.distance), finish: FINISH_METERS, score: this.score, hearts: this.hearts, stage, speed: this.phase === 'running' ? Math.round(this.speed) : 0, coins: this.coins, fps: this.fps, lane: this.targetLane + 1 };
  }

  start() {
    this.distance = 0;
    this.score = 0;
    this.hearts = 3;
    this.coins = 0;
    this.targetLane = 1;
    this.carPosition = 0;
    this.laneStartPosition = 0;
    this.laneChangeStartedAt = 0;
    this.speed = 55;
    this.impactUntil = 0;
    this.traffic = [];
    this.sparks = [];
    this.nextSpawn = 0.3;
    this.objectId = 0;
    this.invulnerableUntil = 0;
    this.lastStage = 1;
    this.lastTick = 0;
    this.pendingPoseCapture = null;
    this.poseLatencies = [];
    this.poseLatencyMs = null;
    this.phase = 'running';
  }

  reset() {
    this.start();
    this.phase = 'ready';
    this.speed = 0;
  }

  pause() { if (this.phase === 'running') this.phase = 'paused'; }
  resume() { if (this.phase === 'paused') { this.lastTick = 0; this.phase = 'running'; } }
  moveLane(direction: -1 | 1, capturedAt?: number) {
    if (this.phase !== 'running') return false;
    const nextLane = clamp(this.targetLane + direction, 0, LANES.length - 1);
    if (nextLane === this.targetLane) return false;
    this.laneStartPosition = this.carPosition;
    this.targetLane = nextLane;
    this.laneChangeStartedAt = performance.now();
    if (capturedAt !== undefined) this.pendingPoseCapture = capturedAt;
    return true;
  }

  private burst(x: number, y: number, color: string) {
    for (let index = 0; index < 18; index++) {
      const angle = index * Math.PI * 2 / 18;
      const speed = 70 + Math.random() * 130;
      this.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.65, color });
    }
  }

  private spawn() {
    const lane = LANES[Math.floor(Math.random() * LANES.length)];
    const kind = this.objectId % 3 === 0 ? 'coin' : 'car';
    this.traffic.push({ id: ++this.objectId, lane, depth: 0.025, kind, color: Math.random() < 0.5 ? 'red' : 'green', checked: false, collected: false });
  }

  draw(now: number) {
    const dt = this.lastTick ? clamp((now - this.lastTick) / 1000, 0, 0.05) : 0;
    this.lastTick = now;
    this.frameCount++;
    if (!this.fpsStart) this.fpsStart = now;
    if (now - this.fpsStart >= 1000) {
      this.fps = Math.round(this.frameCount * 1000 / (now - this.fpsStart));
      this.frameCount = 0;
      this.fpsStart = now;
    }

    if (this.phase === 'running') {
      const stage = Math.min(3, Math.floor(this.distance / 600) + 1);
      const targetSpeed = 126 + (stage - 1) * 20;
      this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 1.45);
      this.distance = Math.min(FINISH_METERS, this.distance + this.speed / 3.6 * dt);
      const laneProgress = clamp((now - this.laneChangeStartedAt) / LANE_CHANGE_MS, 0, 1);
      const easedLaneProgress = laneProgress * laneProgress * (3 - 2 * laneProgress);
      this.carPosition = this.laneStartPosition + (LANES[this.targetLane] - this.laneStartPosition) * easedLaneProgress;
      if (this.pendingPoseCapture !== null) {
        this.poseLatencies.push(now - this.pendingPoseCapture);
        if (this.poseLatencies.length > 30) this.poseLatencies.shift();
        this.poseLatencyMs = Math.round(this.poseLatencies.reduce((sum, value) => sum + value, 0) / this.poseLatencies.length);
        this.pendingPoseCapture = null;
      }
      this.nextSpawn -= dt;
      if (this.nextSpawn <= 0) {
        this.spawn();
        this.nextSpawn = Math.max(0.85, 1.65 - stage * 0.18) + Math.random() * 0.42;
      }
      for (const item of this.traffic) {
        item.depth += dt * (0.205 + (stage - 1) * 0.032) * (this.speed / targetSpeed);
        if (!item.checked && item.depth >= 0.86) {
          item.checked = true;
          if (Math.abs(item.lane - this.carPosition) < (item.kind === 'coin' ? 0.31 : 0.34)) {
            const pointY = HORIZON + Math.pow(item.depth, 1.45) * (HEIGHT - HORIZON);
            const pointX = roadCenter(pointY, this.distance) + item.lane * roadHalf(pointY);
            if (item.kind === 'coin') {
              item.collected = true;
              this.coins++;
              this.score += 75;
              this.burst(pointX, pointY, '#ffe58a');
              this.onEvent?.('coin');
            } else if (now >= this.invulnerableUntil) {
              this.hearts--;
              this.invulnerableUntil = now + 1400;
              this.impactUntil = now + 430;
              this.speed = Math.max(55, this.speed * 0.67);
              this.burst(pointX, pointY, '#ff8293');
              this.onEvent?.('hit');
            }
          }
        }
      }
      this.traffic = this.traffic.filter(item => item.depth < 1.18 && !item.collected);
      this.score = Math.max(this.score, Math.floor(this.distance / 4) + this.coins * 75);
      const nextStage = Math.min(3, Math.floor(this.distance / 600) + 1);
      if (nextStage > this.lastStage) { this.lastStage = nextStage; this.onEvent?.('stage'); }
      if (this.hearts <= 0) { this.phase = 'lost'; this.onEvent?.('lost'); }
      else if (this.distance >= FINISH_METERS) { this.phase = 'won'; this.score += this.hearts * 200; this.onEvent?.('won'); }
    }

    this.sparks = this.sparks.filter(spark => spark.life > 0);
    for (const spark of this.sparks) { spark.x += spark.vx * dt; spark.y += spark.vy * dt; spark.vy += 140 * dt; spark.life -= dt; }
    this.render(now);
  }

  private render(now: number) {
    const ctx = this.ctx;
    const stage = this.lastStage;
    const impact = clamp((this.impactUntil - now) / 430, 0, 1);
    ctx.save();
    if (impact > 0) ctx.translate(Math.sin(now * .18) * impact * 5, 0);
    this.sky.draw(ctx, WIDTH, HORIZON, stage, this.distance * .18);
    ctx.fillStyle = ['#a8dc68', '#84d4aa', '#ffd18a'][stage - 1];
    ctx.fillRect(0, HORIZON, WIDTH, HEIGHT - HORIZON);
    paint(ctx, this.village, WIDTH / 2, HORIZON - 43, WIDTH, 130);
    this.drawRoad();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const d = (i / 8 + this.distance / 166) % 1;
        const y = HORIZON + d ** 1.7 * (HEIGHT - HORIZON);
        const x = roadCenter(y, this.distance) + side * (roadHalf(y) + 30 + 55 * d);
        const size = 29 + d * 124;
        const prop = this.scenery[(i + stage + side) % this.scenery.length];
        const w = size * prop.width;
        shadow(ctx, x, y, w * .65);
        paint(ctx, prop.art, x, y - w * prop.base, w, w);
      }
    }
    if (this.phase === 'ready') {
      this.drawTraffic('red', LANES[0], .53);
      this.drawTraffic('green', LANES[2], .39);
      this.drawTraffic('coin', LANES[1], .58);
    }
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const item = this.traffic[i];
      this.drawTraffic(item.kind === 'coin' ? 'coin' : item.color, item.lane, item.depth);
    }
    const playerY = 410;
    const playerX = roadCenter(playerY, this.distance) + this.carPosition * roadHalf(playerY);
    const lean = clamp((LANES[this.targetLane] - this.carPosition) * .21, -.13, .13);
    shadow(ctx, playerX, playerY + 49, 103);
    ctx.save();
    ctx.translate(playerX, playerY);
    ctx.rotate(lean);
    if (this.phase === 'running' && now < this.invulnerableUntil && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = .48;
    paint(ctx, this.sprites.blue, 0, 0, 102, 113);
    ctx.restore();
    for (const spark of this.sparks) {
      ctx.globalAlpha = clamp(spark.life / .65, 0, 1);
      ctx.fillStyle = spark.color; ctx.fillRect(spark.x, spark.y, 6, 6);
    }
    ctx.globalAlpha = 1;
    if (impact > 0) {
      ctx.fillStyle = `rgba(255, 92, 100, ${impact * 0.18})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    ctx.restore();
  }

  private drawRoad() {
    const ctx = this.ctx;
    const road = ctx.createLinearGradient(0, HORIZON, 0, HEIGHT);
    road.addColorStop(0, '#95a3b9');
    road.addColorStop(1, '#627395');
    const stripe = (start: number, end: number, y1: number, y2: number, color: string | CanvasGradient) => {
      const edge = (y: number, fraction: number) => roadCenter(y, this.distance) + fraction * roadHalf(y);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(edge(y1, start), y1); ctx.lineTo(edge(y1, end), y1);
      ctx.lineTo(edge(y2, end), y2); ctx.lineTo(edge(y2, start), y2);
      ctx.fill();
    };
    // Subdivide the bend into strips; the markings grow as they approach the player.
    const step = this.distance / 8;
    const y = (i: number) => HORIZON + (HEIGHT - HORIZON) * clamp((i + step % 1) / 16, 0, 1) ** 1.6;
    for (let i = -1; i < 16; i++) {
      const from = y(i), to = y(i + 1) + 1;
      const index = i - Math.floor(step);
      stripe(-1, 1, from, to, road);
      for (const side of [-1, 1]) {
        stripe(.94 * side, side, from, to, index % 2 ? '#fff4db' : '#ff736e');
        stripe(.893 * side, .905 * side, from, to, '#fff6db');
        if (index % 3 === 0) stripe(.321 * side, .347 * side, from, to, '#fffdf0');
      }
    }
  }

  private drawTraffic(kind: 'coin' | 'green' | 'red', lane: number, depth: number) {
    const y = HORIZON + depth ** 1.45 * (HEIGHT - HORIZON);
    const x = roadCenter(y, this.distance) + lane * roadHalf(y);
    const size = 24 + depth * 79;
    const star = kind === 'coin';
    shadow(this.ctx, x, y + size * .47, size * .92);
    paint(this.ctx, this.sprites[kind], x, y, size, size * (star ? 1 : 1.1));
  }
}
