import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const errors = [];

function checkJsSyntax(filePath) {
  try {
    execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`JS Syntax Error in ${path.relative(ROOT, filePath)}:\n${err.stderr?.toString() || err.message}`);
  }
}

function checkJson(relPath, requiredKeys = []) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) {
    errors.push(`Missing required JSON file: ${relPath}`);
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const key of requiredKeys) {
      if (!(key in parsed)) errors.push(`${relPath} is missing required key: "${key}"`);
    }
    return parsed;
  } catch (err) {
    errors.push(`Invalid JSON in ${relPath}: ${err.message}`);
    return null;
  }
}

function checkCssBraces(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) {
    errors.push(`Missing CSS file: ${relPath}`);
    return;
  }
  // Strip comments and strings before counting braces
  const clean = fs
    .readFileSync(abs, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
  let depth = 0;
  for (const ch of clean) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    if (depth < 0) {
      errors.push(`Unmatched closing "}" in ${relPath}`);
      return;
    }
  }
  if (depth !== 0) {
    errors.push(`Unclosed "{" in ${relPath} (remaining open depth: ${depth})`);
  }
}

// 1. Validate all JS files (syntax check)
const jsDir = path.join(ROOT, 'js');
for (const file of fs.readdirSync(jsDir).sort()) {
  if (file.endsWith('.js')) checkJsSyntax(path.join(jsDir, file));
}
checkJsSyntax(path.join(ROOT, 'sw.js'));

// 2. Validate JSON config files
checkJson('firebase.json', ['hosting']);
checkJson('manifest.json', ['name', 'start_url', 'icons']);

// 3. Validate CSS brace balance
checkCssBraces('style.css');
const cssDir = path.join(ROOT, 'css');
if (fs.existsSync(cssDir)) {
  for (const file of fs.readdirSync(cssDir).sort()) {
    if (file.endsWith('.css')) checkCssBraces(`css/${file}`);
  }
}

// 4. Validate index.html structure & local asset existence
const htmlPath = path.join(ROOT, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
for (const marker of ['<!DOCTYPE html>', '<head>', '</head>', '<body>', '</body>', '</html>', 'id="dynamic-content"', 'class="navbar"']) {
  if (!html.includes(marker)) {
    errors.push(`index.html missing required marker: ${marker}`);
  }
}

const localRefRe = /(?:src|href)=["'](\/(?:js|css|style\.css)[^"']*)["']/g;
let match;
while ((match = localRefRe.exec(html)) !== null) {
  const cleanRel = match[1].split('?')[0].replace(/^\/+/, '');
  if (!fs.existsSync(path.join(ROOT, cleanRel))) {
    errors.push(`index.html references missing local file: /${cleanRel}`);
  }
}

if (errors.length > 0) {
  console.error('\n❌ Validation Failed:\n');
  for (const e of errors) console.error(' • ' + e);
  process.exit(1);
}

console.log('✅ All JS syntax, JSON configs, CSS braces, and index.html local asset checks passed!');