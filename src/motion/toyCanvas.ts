// Keep decoded sprites for the lifetime of the game. The physics tests run without a DOM.
export function sprite(name: string, folder = 'arcade') {
  if (typeof Image === 'undefined') return null;
  const image = new Image();
  image.src = `/assets/toys/${folder}/${name}.webp`;
  return image;
}

export function paint(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (image?.naturalWidth) ctx.drawImage(image, x - width / 2, y - height / 2, width, height);
}

export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, width / 2, width / 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(62,38,75,.22)';
  ctx.fill();
}

export class ToySky {
  private hills = sprite('hills');
  private cloud = sprite('cloud');

  draw(ctx: CanvasRenderingContext2D, width: number, horizon: number, stage: number, offset: number) {
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, ['#76cffb', '#9997e9', '#ffacaa'][stage - 1]);
    sky.addColorStop(1, ['#fff2ce', '#ffe6ed', '#fff3b9'][stage - 1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon);
    for (let i = 0; i < 6; i++) {
      const x = ((i * 240 + 190 - offset + 1440) % 1440) - 120;
      const size = i % 2 ? 132 : 92;
      paint(ctx, this.cloud, x, horizon * 0.25 + (i % 3) * horizon * 0.12, size, size / 2);
    }
    paint(ctx, this.hills, width / 2 - offset / 5, horizon * 0.76, width * 1.6, horizon * 0.55);
  }
}
