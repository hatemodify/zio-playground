// Run after pnpm build. Simulate an installed, cache-first release on the same
// origin as the new build, without touching real profiles or production data.
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';
import { readFileSync } from 'node:fs';

const lessonClip = '/assets/audio/ko-math-count.mp3';
const worker = readFileSync('dist/sw.js', 'utf8');
const previous = `<html><body>예전 화면<script>navigator.serviceWorker.register('/sw.js')</script></body></html>`;
const oldWorker = `
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    event.respondWith(new Response(${JSON.stringify(previous)}, {headers:{'Content-Type':'text/html;charset=UTF-8'}}));
  }
});`;
let old = true;
let failAudio = true;
let audioAttempts = 0;
let workerRevision = 0;
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
  plugins: [
    {
      name: 'simulate-old-app',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/sw.js') {
            res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
            res.end(old ? oldWorker : worker + '\n// revision ' + workerRevision);
          } else if (old) {
            res.writeHead(200, { 'Content-Type': 'text/html;charset=UTF-8' });
            res.end(previous);
          } else if (req.url === lessonClip && failAudio) {
            audioAttempts++;
            res.writeHead(503);
            res.end();
          } else next();
        });
      },
    },
  ],
});
const baseURL = server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.route('https://**/*', (route) => route.abort());
  await page.goto('/');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(() => {
    localStorage.setItem(
      'kidsedu-settings',
      JSON.stringify({ version: 1, state: { onboarded: true, stickerThemeChosen: true } }),
    );
    localStorage.setItem(
      'kidsedu-progress',
      JSON.stringify({
        version: 1,
        state: { items: {}, nickname: '테스트', mathStories: ['more-apple-2-add-1'] },
      }),
    );
  });
  await page.reload();
  await expect(page.getByText('예전 화면')).toBeVisible();
  old = false;
  await page.goto('/numbers?update=1', { waitUntil: 'commit' });
  await expect(page.locator('.math-cover')).toContainText('1/12', { timeout: 20000 });
  await expect(page).toHaveURL('/numbers');
  await expect.poll(() => audioAttempts, { timeout: 20000 }).toBeGreaterThan(0);
  failAudio = false;
  await expect
    .poll(
      async () => {
        return page.evaluate(async (path) => {
          // A subsequent online event resumes only the missing resources.
          window.dispatchEvent(new Event('online'));
          return !!(await caches.match(path, { ignoreSearch: true }));
        }, lessonClip);
      },
      { timeout: 20000 },
    )
    .toBe(true);
  // The browser can recheck the worker during a navigation. A worker-only
  // change must not reload an already up-to-date menu.
  workerRevision++;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const changed = new Promise((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true }),
    );
    await registration.update();
    await changed;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  await expect(page.locator('.math-cover')).toContainText('1/12');
  await context.setOffline(true);
  await page.goto('/numbers/math');
  await expect(page.locator('.math-story')).toContainText('쿠키');
  expect(await page.evaluate(async (path) => (await fetch(path)).ok, lessonClip)).toBe(true);
  console.log('이전 앱 업데이트, 진도 유지, 음성 재시도, 오프라인 수업 확인 완료');
} finally {
  await browser.close();
  await server.close();
}
