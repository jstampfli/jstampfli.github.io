import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlFiles = ['index.html', 'privacy.html', 'security.html', 'support.html'];
const errors = [];

for (const file of htmlFiles) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    errors.push(`Missing file: ${file}`);
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${file}: missing <title>`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) errors.push(`${file}: missing meta description`);
  if (!/<link rel="canonical" href="https:\/\/jstampfli\.github\.io\/[^"]*"/.test(html)) {
    errors.push(`${file}: missing canonical URL`);
  }
  if (!html.includes('LRG26x5ZZD-yGsJe_ZC1urZD1VvMv4bTo_1xNkigrCM')) {
    errors.push(`${file}: missing Google Search Console verification tag`);
  }
  if (
    /<script[^>]+src=["']https?:\/\//i.test(html) ||
    /<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:\/\//i.test(html) ||
    /<link[^>]+href=["']https?:\/\/[^>]+rel=["']stylesheet["']/i.test(html)
  ) {
    errors.push(`${file}: forbidden external CDN script or stylesheet link`);
  }

  // Validate local relative links
  const attrRe = /(?:href|src)="([^"]+)"/g;
  let m;
  while ((m = attrRe.exec(html)) !== null) {
    const target = m[1];
    if (
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:') ||
      target.startsWith('#')
    ) {
      continue;
    }
    const clean = target.split('#')[0];
    if (clean === './' || clean === '') continue;
    const localTarget = clean.replace(/^\.\//, '');
    if (!fs.existsSync(path.join(root, localTarget))) {
      errors.push(`${file}: broken local reference "${target}"`);
    }
  }
}

// Validate JSON-LD on index.html
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ldMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
if (!ldMatch) {
  errors.push('index.html: missing JSON-LD Organization block');
} else {
  try {
    const parsed = JSON.parse(ldMatch[1]);
    if (parsed['@type'] !== 'Organization' || parsed.name !== 'SMHGL') {
      errors.push('index.html: invalid JSON-LD Organization identity');
    }
  } catch (err) {
    errors.push(`index.html: invalid JSON-LD syntax: ${err.message}`);
  }
}

for (const asset of [
  'styles.css',
  'robots.txt',
  'sitemap.xml',
  'assets/brand/smhgl-logo-512.png',
  'assets/brand/smhgl-logo-144.png',
  'assets/brand/favicon.png',
  'assets/brand/brand-tokens.json',
]) {
  if (!fs.existsSync(path.join(root, asset))) errors.push(`Missing asset: ${asset}`);
}

if (errors.length > 0) {
  console.error('Site validation FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Site validation PASSED (${htmlFiles.length} HTML pages, valid JSON-LD, zero external CDNs, zero broken local links).`);
