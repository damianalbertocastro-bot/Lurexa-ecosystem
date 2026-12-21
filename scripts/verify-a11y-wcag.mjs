#!/usr/bin/env node

/**
 * scripts/verify-a11y-wcag.mjs
 *
 * Automated verification suite for WCAG 2.1 AA Accessibility & Keyboard Navigation:
 * - Reduced motion media queries & CSS rules
 * - Skip to content navigation landmarks
 * - Dialog & modal ARIA & keyboard escape trapping
 * - Interactive command palette arrow & enter navigation
 * - Audio visualizer ARIA labels and roles
 * - Root layout landmark coverage across all products
 */

import fs from 'node:fs';
import path from 'node:path';

let passed = 0;
let failed = 0;

function check(title, condition, detail = '') {
  if (condition) {
    console.log(`  ✅ ${title}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${title}`);
    if (detail) console.error(`     └─ ${detail}`);
    failed++;
  }
}

console.log('\n♿ LUREXA WCAG 2.1 AA ACCESSIBILITY & KEYBOARD NAVIGATION VERIFICATION\n');

// 1. theme.css reduced motion & skip link
const themeCssPath = path.resolve('packages/tokens/src/theme.css');
const themeCss = fs.readFileSync(themeCssPath, 'utf8');

check('theme.css defines prefers-reduced-motion query', themeCss.includes('prefers-reduced-motion: reduce'));
check('theme.css disables animations in reduced motion mode', themeCss.includes('animation: none !important'));
check('theme.css defines .skip-link styles', themeCss.includes('.skip-link'));

// 2. SkipToContent UI Component
const skipToContentPath = path.resolve('packages/ui/src/SkipToContent.tsx');
check('SkipToContent.tsx component exists', fs.existsSync(skipToContentPath));
if (fs.existsSync(skipToContentPath)) {
  const skipSrc = fs.readFileSync(skipToContentPath, 'utf8');
  check('SkipToContent uses sr-only and focus:not-sr-only', skipSrc.includes('sr-only') && skipSrc.includes('focus:not-sr-only'));
  check('SkipToContent binds targetId href anchor', skipSrc.includes('href={`#${targetId}`}'));
}

// 3. Modal a11y
const modalPath = path.resolve('packages/ui/src/Modal.tsx');
check('Modal.tsx exists', fs.existsSync(modalPath));
if (fs.existsSync(modalPath)) {
  const modalSrc = fs.readFileSync(modalPath, 'utf8');
  check('Modal uses role="dialog" and aria-modal="true"', modalSrc.includes('role="dialog"') && modalSrc.includes('aria-modal="true"'));
  check('Modal closes on Escape key', modalSrc.includes('e.key === "Escape"'));
  check('Modal has focus-visible ring styling', modalSrc.includes('focus-visible:ring-'));
}

// 4. CommandPalette keyboard navigation
const commandPalettePath = path.resolve('packages/ui/src/CommandPalette.tsx');
check('CommandPalette.tsx exists', fs.existsSync(commandPalettePath));
if (fs.existsSync(commandPalettePath)) {
  const cpSrc = fs.readFileSync(commandPalettePath, 'utf8');
  check('CommandPalette handles ArrowDown key', cpSrc.includes('ArrowDown'));
  check('CommandPalette handles ArrowUp key', cpSrc.includes('ArrowUp'));
  check('CommandPalette handles Enter key', cpSrc.includes('Enter'));
  check('CommandPalette handles Escape key', cpSrc.includes('Escape'));
}

// 5. EcosystemDropdown ARIA
const dropdownPath = path.resolve('packages/ui/src/EcosystemDropdown.tsx');
check('EcosystemDropdown.tsx exists', fs.existsSync(dropdownPath));
if (fs.existsSync(dropdownPath)) {
  const dropSrc = fs.readFileSync(dropdownPath, 'utf8');
  check('EcosystemDropdown implements aria-haspopup', dropSrc.includes('aria-haspopup="true"'));
  check('EcosystemDropdown implements aria-expanded', dropSrc.includes('aria-expanded={isOpen}'));
  check('EcosystemDropdown implements role="menu" and role="menuitem"', dropSrc.includes('role="menu"') && dropSrc.includes('role="menuitem"'));
}

// 6. Audio Waveform & Canvas Visualizer
const waveformPath = path.resolve('packages/ui/src/AudioWaveform.tsx');
const visualizerPath = path.resolve('packages/ui/src/RealtimeCoachCanvasVisualizer.tsx');
if (fs.existsSync(waveformPath)) {
  const waveSrc = fs.readFileSync(waveformPath, 'utf8');
  check('AudioWaveform includes role="img" and aria-label', waveSrc.includes('role="img"') && waveSrc.includes('aria-label='));
  check('AudioWaveform respects motion-reduce', waveSrc.includes('motion-reduce:'));
}
if (fs.existsSync(visualizerPath)) {
  const vizSrc = fs.readFileSync(visualizerPath, 'utf8');
  check('RealtimeCoachCanvasVisualizer includes role="img" and aria-label', vizSrc.includes('role="img"') && vizSrc.includes('aria-label='));
}

// 7. Layouts have SkipToContent
const layouts = [
  { app: 'learn-web', path: 'apps/learn-web/app/layout.tsx' },
  { app: 'coach-web', path: 'apps/coach-web/app/layout.tsx' },
  { app: 'teach-web', path: 'apps/teach-web/app/layout.tsx' },
  { app: 'admin-portal', path: 'apps/admin-portal/app/layout.tsx' },
  { app: 'insight-web', path: 'apps/insight-web/app/layout.tsx' },
  { app: 'studio-web', path: 'apps/studio-web/app/layout.tsx' },
  { app: 'web', path: 'apps/web/app/layout.tsx' },
  { app: 'docs', path: 'apps/docs/app/layout.tsx' },
];

for (const { app, path: lPath } of layouts) {
  const fullPath = path.resolve(lPath);
  if (fs.existsSync(fullPath)) {
    const src = fs.readFileSync(fullPath, 'utf8');
    check(`${app} layout mounts SkipToContent`, src.includes('SkipToContent'));
  } else {
    check(`${app} layout exists`, false, `Missing ${lPath}`);
  }
}

// 8. Phase 4 resilience, dialog, mobile-token, theme & button hardening
const allWebApps = [
  'web',
  'learn-web',
  'coach-web',
  'teach-web',
  'admin-portal',
  'docs',
  'studio-web',
  'insight-web',
];

function collectFiles(dirPath, extensions, results = []) {
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.turbo' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, extensions, results);
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

for (const app of allWebApps) {
  const hasLoading = fs.existsSync(path.resolve(`apps/${app}/app/loading.tsx`));
  const hasError = fs.existsSync(path.resolve(`apps/${app}/app/error.tsx`));
  check(`${app} defines root app/loading.tsx and app/error.tsx`, hasLoading && hasError, `loading=${hasLoading}, error=${hasError}`);
}

const webAppSourceFiles = allWebApps.flatMap((app) => collectFiles(path.resolve(`apps/${app}/app`), ['.ts', '.tsx']));
const dialogHits = [];
for (const file of webAppSourceFiles) {
  const src = fs.readFileSync(file, 'utf8');
  if (/\b(?:window\.)?(?:alert|confirm)\(/.test(src)) {
    dialogHits.push(path.relative(process.cwd(), file));
  }
}
check('Zero native alert()/confirm() calls across all 8 web apps', dialogHits.length === 0, dialogHits.join(', '));

const mobileFiles = collectFiles(path.resolve('apps/mobile'), ['.ts', '.tsx']);
const mobileVarHits = mobileFiles
  .filter((file) => fs.readFileSync(file, 'utf8').includes('var(--'))
  .map((file) => path.relative(process.cwd(), file));
check('Zero CSS var(-- references in apps/mobile', mobileVarHits.length === 0, mobileVarHits.join(', '));

const allCodeFiles = [
  ...collectFiles(path.resolve('apps'), ['.ts', '.tsx', '.css', '.mjs']),
  ...collectFiles(path.resolve('packages'), ['.ts', '.tsx', '.css', '.mjs']),
];
const slate850Hits = allCodeFiles
  .filter((file) => fs.readFileSync(file, 'utf8').includes('slate-850'))
  .map((file) => path.relative(process.cwd(), file));
check('Zero invalid slate-850 classes across apps/ and packages/', slate850Hits.length === 0, slate850Hits.join(', '));

const linkFiles = [
  ...webAppSourceFiles,
  ...collectFiles(path.resolve('packages/ui/src'), ['.ts', '.tsx']),
];
const localhostHits = linkFiles
  .filter((file) => fs.readFileSync(file, 'utf8').includes('localhost:300'))
  .map((file) => path.relative(process.cwd(), file));
check('Zero hardcoded localhost:300 links across apps/*/app/ and packages/ui/src/', localhostHits.length === 0, localhostHits.join(', '));

const darkBlockMatch = themeCss.match(/\[data-theme="dark"\][\s\S]*?\n\}/);
const darkBlock = darkBlockMatch ? darkBlockMatch[0] : '';
check('theme.css does not invert --color-brand-navy in dark block', darkBlock.length > 0 && !/--color-brand-navy\s*:/.test(darkBlock));
check('theme.css defines semantic --lx-ink, --lx-surface, --lx-canvas, --lx-muted tokens',
  ['--lx-ink:', '--lx-surface:', '--lx-canvas:', '--lx-muted:'].every((token) => darkBlock.includes(token)));

const buttonPath = path.resolve('packages/ui/src/button.tsx');
const buttonSrc = fs.readFileSync(buttonPath, 'utf8');
check('Button supports unstyled variant and custom solid-background protection',
  buttonSrc.includes('"unstyled"') && buttonSrc.includes('CUSTOM_SOLID_BG_PATTERN'));

console.log('\n────────────────────────────────────────');
console.log(`A11y Verification Summary: ${passed} passed, ${failed} failed`);
console.log('────────────────────────────────────────\n');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 All WCAG 2.1 AA Accessibility & Keyboard Navigation checks passed!\n');
  process.exit(0);
}
