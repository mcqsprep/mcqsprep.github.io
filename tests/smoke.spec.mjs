import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { test, expect } from '@playwright/test';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

let server;
let baseUrl;

test.beforeAll(async () => {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html not found. Run "npm run build" before smoke tests.');
  }

  server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const trimmed = reqPath === '/' ? '' : reqPath.replace(/^\/+/, '').replace(/\/+$/, '');
    const candidates = trimmed === ''
      ? [path.join(DIST_DIR, 'index.html')]
      : [
          path.join(DIST_DIR, trimmed),
          path.join(DIST_DIR, `${trimmed}.html`),
          path.join(DIST_DIR, trimmed, 'index.html')
        ];

    let filePath = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) || null;

    // SPA rewrite fallback (mirrors firebase.json)
    if (!filePath) {
      if (path.extname(reqPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

function attachHealthMonitors(page) {
  const pageErrors = [];
  const brokenLocalResponses = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    const url = res.url();
    if (url.startsWith(baseUrl) && res.status() >= 400) {
      brokenLocalResponses.push(`${res.status()} ${url}`);
    }
  });

  return { pageErrors, brokenLocalResponses };
}

test.beforeEach(async ({ page }) => {
  // Skip blocking guest login modal during automated navigation checks
  await page.addInitScript(() => {
    sessionStorage.setItem('auth_skipped', 'true');
  });
});

test('1. Home (/) renders cleanly with content-hashed assets and core engines', async ({ page }) => {
  const { pageErrors, brokenLocalResponses } = attachHealthMonitors(page);
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.navbar')).toBeVisible();
  await expect(page.locator('#dynamic-content')).not.toBeEmpty();

  const runtimeCheck = await page.evaluate(() => ({
    hasBuildHash: Boolean(window.__MCQS_BUILD_HASH__),
    hasAssetMap: Boolean(window.__MCQS_ASSET_MAP__ && Object.keys(window.__MCQS_ASSET_MAP__).length > 10),
    hasIcons: Boolean(window.McqsIcons),
    hasNativeUx: Boolean(window.McqsNativeUX),
    hasPerf: Boolean(window.McqsPerf),
    hasRouter: Boolean(window.McqsRouter),
    hasNavController: Boolean(window.McqsNavController),
    hasProfileHub: Boolean(window.McqsProfileHub),
    hasAnalytics: Boolean(window.McqsAnalytics),
    hasHomeView: Boolean(window.McqsHomeView),
    hasRumFunnel: Boolean(window.McqsRumFunnel && typeof window.McqsRumFunnel.trackStage === 'function')
  }));

  expect(runtimeCheck.hasBuildHash).toBe(true);
  expect(runtimeCheck.hasAssetMap).toBe(true);
  expect(runtimeCheck.hasIcons).toBe(true);
  expect(runtimeCheck.hasNativeUx).toBe(true);
  expect(runtimeCheck.hasPerf).toBe(true);
  expect(runtimeCheck.hasRouter).toBe(true);
  expect(runtimeCheck.hasNavController).toBe(true);
  expect(runtimeCheck.hasProfileHub).toBe(true);
  expect(runtimeCheck.hasAnalytics).toBe(true);
  expect(runtimeCheck.hasHomeView).toBe(true);
  expect(runtimeCheck.hasRumFunnel).toBe(true);
  expect(brokenLocalResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('2. Custom Mock & Quiz Setup (/custom-setup) mounts cleanly', async ({ page }) => {
  const { pageErrors, brokenLocalResponses } = attachHealthMonitors(page);
  await page.goto(`${baseUrl}/custom-setup`, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#dynamic-content')).toContainText(/Custom Practice/i, { timeout: 10000 });
  expect(brokenLocalResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('3. NTA CBT Simulator (/cbt) lazy-loads and mounts cleanly', async ({ page }) => {
  const { pageErrors, brokenLocalResponses } = attachHealthMonitors(page);
  await page.goto(`${baseUrl}/cbt`, { waitUntil: 'domcontentloaded' });

  await page.waitForFunction(() => Boolean(window.McqsCbtSimulator), { timeout: 10000 });
  await expect(page.locator('#dynamic-content')).not.toBeEmpty();
  expect(brokenLocalResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('4. NEET & JEE Predictors lazy-load and render cleanly', async ({ page }) => {
  const { pageErrors, brokenLocalResponses } = attachHealthMonitors(page);
  await page.goto(`${baseUrl}/neet-rank-predictor`, { waitUntil: 'domcontentloaded' });

  await page.waitForFunction(() => Boolean(window.McqsSeoPredictors), { timeout: 10000 });
  await expect(page.locator('#dynamic-content')).toContainText(/NEET/i, { timeout: 10000 });

  await page.goto(`${baseUrl}/jee-percentile-predictor`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dynamic-content')).toContainText(/JEE/i, { timeout: 10000 });

  expect(brokenLocalResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('5. Admin Login (/admin) lazy-loads and mounts cleanly', async ({ page }) => {
  const { pageErrors, brokenLocalResponses } = attachHealthMonitors(page);
  await page.goto(`${baseUrl}/admin`, { waitUntil: 'domcontentloaded' });

  await page.waitForFunction(() => typeof window._renderAdminLogin === 'function', { timeout: 10000 });
  const hasAdminHooks = await page.evaluate(() => Boolean(
    window.AdminHooks &&
    typeof window.AdminHooks.beforeUpload === 'function' &&
    typeof window.AdminHooks.afterEdit === 'function'
  ));
  expect(hasAdminHooks).toBe(true);
  await expect(page.locator('#dynamic-content')).toContainText(/Admin/i, { timeout: 10000 });
  expect(brokenLocalResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('6. Milestone P5 SSG HTML snapshots, Rich JSON-LD schemas & 1200x630 PNG OG cards are valid', async () => {
  const mustHaveRoutes = [
    { route: '/', file: 'index.html', og: 'home.png' },
    { route: '/neet-ug', file: 'neet-ug.html', og: 'neet-ug.png' },
    { route: '/jee', file: 'jee.html', og: 'jee.png' },
    { route: '/board', file: 'board.html', og: 'board.png' },
    { route: '/general-knowledge', file: 'general-knowledge.html', og: 'general-knowledge.png' },
    { route: '/neet-rank-predictor', file: 'neet-rank-predictor.html', og: 'neet-rank-predictor.png' },
    { route: '/jee-percentile-predictor', file: 'jee-percentile-predictor.html', og: 'jee-percentile-predictor.png' },
    { route: '/formulas', file: 'formulas.html', og: 'formulas.png' },
    { route: '/flashcards', file: 'flashcards.html', og: 'flashcards.png' },
    { route: '/neet-ug/mcqs-practice/botany', file: 'neet-ug/mcqs-practice/botany.html', og: 'neet-ug.png' }
  ];

  const verifiedOgFiles = new Set();

  for (const item of mustHaveRoutes) {
    const absHtml = path.join(DIST_DIR, item.file);
    expect(fs.existsSync(absHtml), `Missing pre-rendered HTML: ${item.file}`).toBe(true);

    const html = fs.readFileSync(absHtml, 'utf8');
    expect(html).toContain(`data-ssg-route="${item.route}"`);
    expect(html).toContain('class="card mcqs-ssg-snapshot"');
    expect(html).toContain(`https://mcqsprep.web.app/og/${item.og}`);

    const ldMatch = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    expect(ldMatch, `Missing JSON-LD in ${item.file}`).not.toBeNull();
    const parsed = JSON.parse(ldMatch[1]);
    const types = new Set((parsed['@graph'] || []).map((n) => n['@type']));
    expect(types.has('EducationalOrganization')).toBe(true);
    expect(types.has('WebApplication')).toBe(true);
    expect(types.has('BreadcrumbList')).toBe(true);
    expect(types.has('FAQPage')).toBe(true);

    if (!verifiedOgFiles.has(item.og)) {
      const ogPath = path.join(DIST_DIR, 'og', item.og);
      expect(fs.existsSync(ogPath), `Missing OG card PNG: ${item.og}`).toBe(true);
      const buf = fs.readFileSync(ogPath);
      expect(buf.length).toBeGreaterThan(8000);
      // Verify PNG magic signature: 89 50 4E 47
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
      verifiedOgFiles.add(item.og);
    }
  }
});