import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const manifestScript = `<script>window.__MCQS_BUILD_HASH__=${JSON.stringify(buildHash)};window.__MCQS_ASSET_MAP__=${JSON.stringify(assetMap)};</script>`;
      html = html.replace('</head>', `    ${manifestScript}\n</head>`);
      fs.writeFileSync(path.join(DIST, 'index.html'), html, 'utf8');

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(DIST, 'assets');

function sha8(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex').slice(0, 8);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function mcqsBuildPipelinePlugin() {
  const virtualId = 'virtual:mcqs-entry';
  const resolvedVirtualId = '\0' + virtualId;

  return {
    name: 'mcqs-vite-content-hash-and-sw',

    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
      return null;
    },

    load(id) {
      if (id === resolvedVirtualId) return 'export const mcqsBuild = true;';
      return null;
    },

    async closeBundle() {
      fs.rmSync(DIST, { recursive: true, force: true });
      ensureDir(DIST);
      ensureDir(ASSETS_DIR);
      ensureDir(path.join(DIST, 'js'));
      ensureDir(path.join(DIST, 'css'));

      const assetMap = {};
      const hashInputs = [];
      let totalRawBytes = 0;
      let totalMinBytes = 0;

      // 1. Minify & content-hash all CSS files (style.css + css/*.css)
      const cssSources = [];
      if (fs.existsSync(path.join(ROOT, 'style.css'))) {
        cssSources.push({ rel: '/style.css', abs: path.join(ROOT, 'style.css'), base: 'style' });
      }
      const cssDir = path.join(ROOT, 'css');
      if (fs.existsSync(cssDir)) {
        for (const file of fs.readdirSync(cssDir).sort()) {
          if (!file.endsWith('.css')) continue;
          cssSources.push({
            rel: `/css/${file}`,
            abs: path.join(cssDir, file),
            base: file.replace(/\.css$/, '')
          });
        }
      }

      for (const item of cssSources) {
        const raw = fs.readFileSync(item.abs, 'utf8');
        totalRawBytes += Buffer.byteLength(raw, 'utf8');
        const result = await transform(raw, { loader: 'css', minify: true });
        const minCode = result.code;
        totalMinBytes += Buffer.byteLength(minCode, 'utf8');

        const hash = sha8(minCode);
        const hashedUrl = `/assets/${item.base}.${hash}.css`;
        fs.writeFileSync(path.join(ASSETS_DIR, `${item.base}.${hash}.css`), minCode, 'utf8');

        // Also keep minified copy at original path for any fallback lookup
        fs.writeFileSync(path.join(DIST, item.rel.slice(1)), minCode, 'utf8');
        assetMap[item.rel] = hashedUrl;
        hashInputs.push(`${item.rel}:${hash}`);
      }

      // 2. Minify & content-hash all JS files (preserves global fn/var names for inline handlers & cross-script globals)
      const jsDir = path.join(ROOT, 'js');
      if (fs.existsSync(jsDir)) {
        for (const file of fs.readdirSync(jsDir).sort()) {
          if (!file.endsWith('.js')) continue;
          const abs = path.join(jsDir, file);
          const rel = `/js/${file}`;
          const base = file.replace(/\.js$/, '');
          const raw = fs.readFileSync(abs, 'utf8');
          totalRawBytes += Buffer.byteLength(raw, 'utf8');

          const result = await transform(raw, {
            loader: 'js',
            minifyWhitespace: true,
            minifySyntax: true,
            minifyIdentifiers: false,
            legalComments: 'none'
          });
          const minCode = result.code;
          totalMinBytes += Buffer.byteLength(minCode, 'utf8');

          const hash = sha8(minCode);
          const hashedUrl = `/assets/${base}.${hash}.js`;
          fs.writeFileSync(path.join(ASSETS_DIR, `${base}.${hash}.js`), minCode, 'utf8');
          fs.writeFileSync(path.join(DIST, 'js', file), minCode, 'utf8');

          assetMap[rel] = hashedUrl;
          hashInputs.push(`${rel}:${hash}`);
        }
      }

      const buildHash = sha8(hashInputs.join('|') + '|' + fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));

      // 3. Rewrite index.html with exact content-hashed URLs & inject runtime asset map
      let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
      for (const [origPath, hashedUrl] of Object.entries(assetMap)) {
        const escaped = origPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(["'])${escaped}(?:\\?v=[^"']*)?\\1`, 'g');
        html = html.replace(re, `$1${hashedUrl}$1`);
      }

      const manifestScript = `<script>window.__MCQS_BUILD_HASH__=${JSON.stringify(buildHash)};window.__MCQS_ASSET_MAP__=${JSON.stringify(assetMap)};</script>`;
      html = html.replace('</head>', `    ${manifestScript}\n</head>`);
      fs.writeFileSync(path.join(DIST, 'index.html'), html, 'utf8');

      // Milestone P5: Pre-render 24 static SEO HTML pages + 12 high-res 1200x630 PNG OG cards
      await runSeoPrerender({
        distDir: DIST,
        baseHtml: html,
        siteOrigin: 'https://mcqsprep.web.app'
      });

      // 4. Auto-generate content-hashed Service Worker precache manifest in dist/sw.js
      const corePrecacheKeys = [
        '/style.css',
        '/css/tokens.css',
        '/css/layout.css',
        '/css/components.css',
        '/css/themes.css',
        '/js/0-icons.js',
        '/js/0b-native-ux.js',
        '/js/0c-perf-engine.js',
        '/js/1-config.js',
        '/js/2-auth-router.js',
        '/js/3-ui-progress.js',
        '/js/nav-controller.js',
        '/js/profile-hub.js',
        '/js/analytics-view.js',
        '/js/home-view.js',
        '/js/4-quiz-engine.js',
        '/js/5-ai-tutor.js',
        '/js/9-offline-reminders.js'
      ];

      const precacheList = [
        '/',
        '/index.html',
        '/manifest.json',
        '/icon-192.png',
        '/icon-512.png',
        ...corePrecacheKeys.map((k) => assetMap[k]).filter(Boolean)
      ];

      let swCode = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
      swCode = swCode.replace(
        /const\s+CACHE_NAME\s*=\s*['"][^'"]+['"]\s*;/,
        `const CACHE_NAME = 'mcqsprep-cache-${buildHash}';`
      );
      swCode = swCode.replace(
        /const\s+ASSETS\s*=\s*\[[\s\S]*?\];/,
        `const ASSETS = ${JSON.stringify(precacheList, null, 4)};`
      );
      fs.writeFileSync(path.join(DIST, 'sw.js'), swCode, 'utf8');

      // 5. Copy root static public files (icons, manifest, robots, sitemap, verification files)
      const staticExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico', '.json', '.xml', '.txt', '.webmanifest']);
      const skipRootFiles = new Set(['package.json', 'package-lock.json', 'firebase.json']);
      for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        if (skipRootFiles.has(entry.name)) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (staticExts.has(ext) || (ext === '.html' && entry.name !== 'index.html')) {
          fs.copyFileSync(path.join(ROOT, entry.name), path.join(DIST, entry.name));
        }
      }

      const savedPct = totalRawBytes > 0 ? (((totalRawBytes - totalMinBytes) / totalRawBytes) * 100).toFixed(1) : '0.0';
      console.log(`\n✅ MCQsPrep Vite Build Complete [hash: ${buildHash}]`);
      console.log(`   Assets hashed: ${Object.keys(assetMap).length} files`);
      console.log(`   Minified JS+CSS: ${(totalRawBytes / 1024).toFixed(1)} KB -> ${(totalMinBytes / 1024).toFixed(1)} KB (-${savedPct}%)\n`);
    }
  };
}

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: 'virtual:mcqs-entry'
    }
  },
  plugins: [mcqsBuildPipelinePlugin()]
});