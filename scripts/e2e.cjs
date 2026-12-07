// End-to-end check: daily burst, weak-spot detection, parent hub, importer, NVR rendering.
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || '/tmp/claude-0/shots';
const URL = process.env.APP_URL || 'http://localhost:4173/';
const fs = require('fs');
const log = (...a) => console.log('•', ...a);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL);
  await page.getByText('Start the big mission').waitFor();
  await page.screenshot({ path: `${OUT}/01-home-tablet.png`, fullPage: true });
  log('home loaded');

  // ---- Daily burst: answer warm-up + sprint correctly, focus block wrongly (to create a weak spot)
  await page.getByText('Start the big mission').click();
  let answered = 0, stretchSeen = false, wrongInFocus = 0;
  for (let guard = 0; guard < 80; guard++) {
    if (await page.getByText('Let’s go!').isVisible().catch(() => false)) { await page.getByText('Let’s go!').click(); continue; }
    if (await page.getByText('Skip break').isVisible().catch(() => false)) { stretchSeen = true; await page.getByText('Skip break').click(); continue; }
    if (await page.getByText(/Adventure complete, /).isVisible().catch(() => false)) break;
    const block = await page.locator('main span:has(svg.lucide-footprints)').first().innerText().catch(() => '');
    const radios = page.getByRole('radio');
    const n = await radios.count();
    if (!n) { await page.waitForTimeout(100); continue; }
    if (answered === 1) await page.getByText('Show Clue').click();
    if (answered === 2) { await page.getByText('Show Clue').click(); await page.getByText('Show Worked Answer').click(); }
    // pick: in focus block choose a wrong option; otherwise the right one (read from DOM after a check is impossible) → choose first and accept
    const isFocus = block.startsWith('Core Skill');
    // We cannot see the answer before checking, so: in focus pick option A; elsewhere pick option B.
    await radios.nth(isFocus ? 0 : 1).click();
    if (answered === 4) await page.screenshot({ path: `${OUT}/02-question-tablet.png`, fullPage: true });
    await page.getByRole('button', { name: /Check answer/ }).click();
    if (isFocus) wrongInFocus++;
    if (answered === 4) await page.screenshot({ path: `${OUT}/03-feedback-tablet.png`, fullPage: true });
    answered++;
    await page.getByRole('button', { name: /^(Next|Finish)/ }).click();
  }
  await page.getByText(/Adventure complete, /).waitFor();
  await page.screenshot({ path: `${OUT}/04-summary.png` });
  log('daily burst answered', answered, 'stretch break seen', stretchSeen);
  await page.getByText('Back to base camp').click();
  const vaultText = await page.locator('button:has-text("Mistake Vault")').innerText();
  log('vault tile:', vaultText.replace(/\n/g, ' | '));
  await page.screenshot({ path: `${OUT}/05-home-after.png`, fullPage: true });

  // ---- Parent hub
  await page.getByLabel('Parent hub').click();
  for (const d of '1234') await page.getByLabel(`Digit ${d}`).click();
  await page.getByText('Coaching dashboard').waitFor();
  await page.screenshot({ path: `${OUT}/06-parent-overview.png`, fullPage: true });
  const weak = await page.locator('section:has-text("Top 3 priority weak spots")').innerText();
  log('weak spots panel:', weak.split('\n').slice(0, 6).join(' | '));
  const assign = page.getByRole('button', { name: /Add to Tomorrow/ }).first();
  if (await assign.isVisible().catch(() => false)) { await assign.click(); log('assigned weak spot to tomorrow'); }
  await page.getByRole('button', { name: 'Mastery Heatmap' }).click();
  await page.screenshot({ path: `${OUT}/07-heatmap.png`, fullPage: true });
  await page.getByRole('button', { name: 'Coaching', exact: true }).click();
  await page.screenshot({ path: `${OUT}/08-coaching.png`, fullPage: true });
  log('coaching cards:', await page.locator('article').count());

  // ---- Import: pasted text + answer key
  await page.getByRole('button', { name: 'Import Papers', exact: true }).click();
  await page.getByLabel('Source paper name').fill('Trafford Practice Mix');
  await page.locator('#raw').fill(`1  Which word means the same as "rapid"?\nA slow\nB quick\nC heavy\nD loud\nE bright\n\n2.  What is 7 × 8?\nA) 54\nB) 56\nC) 58\nD) 64\nE) 48\n\n3  Find the next number: 3, 6, 12, 24, ?\nA 36  \nB 48\nC 30\nD 42\nE 44`);
  await page.locator('#key').fill('1. B  2. B  3. B');
  await page.getByRole('button', { name: 'Split into questions' }).click();
  await page.getByText(/Check and tag 3 questions/).waitFor();
  await page.screenshot({ path: `${OUT}/09-import-preview.png`, fullPage: true });
  const ready = await page.locator('span.chip:has-text("ready")').first().innerText();
  log('import preview:', ready);
  await page.getByRole('button', { name: /Save 3 to Question Bank/ }).first().click();
  await page.getByText(/Saved 3 questions/).waitFor();
  log('imported 3 pasted questions');

  // ---- Import: real GL familiarisation PDF through pdf.js in the browser
  const pdf = process.env.TEST_PDF;
  if (pdf && fs.existsSync(pdf)) {
    await page.getByLabel('Source paper name').fill('GL Familiarisation English 1');
    await page.locator('input[type=file][accept*=".pdf"]').first().setInputFiles(pdf);
    await page.getByText(/Check and tag \d+ questions/).waitFor({ timeout: 30000 });
    const h = await page.getByText(/Check and tag \d+ questions/).innerText();
    const passage = await page.getByLabel('Passage title').count();
    log('pdf import preview:', h, '| passages:', passage);
    await page.screenshot({ path: `${OUT}/10-pdf-import.png` });
  }

  // ---- Bank: paper library has imported paper; NVR generated previews render
  await page.getByRole('button', { name: 'Question Bank', exact: true }).click();
  const lib = await page.locator('section:has-text("Paper Library")').first().innerText();
  log('library has Trafford Practice Mix:', lib.includes('Trafford Practice Mix'));
  for (const t of ['Sequences', 'Matrices (Grids)', '2D-to-3D Nets & Cubes', 'Code Breaking', 'Rotations & Reflections']) {
    await page.locator('button.chip', { hasText: t }).first().click();
    await page.waitForTimeout(150);
    const svgs = await page.locator('section:has-text("Generated preview") svg[role=img]').count();
    log(`NVR preview ${t}: ${svgs} svg figures`);
    await page.screenshot({ path: `${OUT}/11-nvr-${t.replace(/[^a-z]/gi, '')}.png`, fullPage: false, clip: undefined });
  }

  // ---- Settings: stage 3, persist across reload
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByText('Stage 3 — Year 6 AGSB Exam Ready').click();
  log('stage 3 checked before reload:', await page.locator('input[name=stage]').nth(2).isChecked());
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByText(/Start the big mission|Do a bonus mission/).waitFor();
  await page.getByLabel('Parent hub').click();
  for (const d of '1234') await page.getByLabel(`Digit ${d}`).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const stage3 = await page.locator('input[name=stage]').nth(2).isChecked();
  log('stage persisted after reload:', stage3);
  // mini mock
  await page.getByRole('button', { name: 'Mock Tests', exact: true }).click();
  await page.getByRole('button', { name: /Mini mock/ }).click();
  await page.getByText(/Question 1 of 16/).waitFor();
  await page.getByRole('button', { name: /Answer sheet/ }).click();
  await page.screenshot({ path: `${OUT}/12-mock-sheet.png`, fullPage: true });
  for (let i = 0; i < 16; i++) {
    await page.getByRole('radio').nth(i % 5).click();
    if (i < 15) await page.getByRole('button', { name: /^Next/ }).click();
  }
  await page.getByRole('button', { name: 'Finish paper' }).click();
  await page.getByRole('button', { name: 'Hand in' }).click();
  await page.getByText('Speed & accuracy benchmark').waitFor();
  await page.screenshot({ path: `${OUT}/13-mock-result.png`, fullPage: true });
  log('mock completed');
  await page.getByText('Back to base camp').click();

  // ---- Next day's plan: assignment should drive focus. Simulate tomorrow by moving the clock.
  const tomorrow = Date.now() + 24 * 3600 * 1000 + 3600 * 1000;
  await page.clock.install({ time: tomorrow });
  await page.reload();
  await page.getByText(/Start the big mission|Do a bonus mission/).waitFor();
  const vaultTomorrow = await page.locator('button:has-text("Mistake Vault")').innerText();
  log('vault tomorrow:', vaultTomorrow.replace(/\n/g, ' | '));
  await page.getByText(/Start the big mission|Do a bonus mission/).click();
  await page.getByText('Let’s go!').waitFor();
  const intro = await page.locator('.animate-pop').innerText();
  log('tomorrow warm-up intro:', intro.replace(/\n/g, ' | '));
  await page.getByText('Let’s go!').click();
  await page.getByLabel('Leave session').click();

  // ---- Responsive NVR check on phone and desktop
  for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
    const p2 = await browser.newPage({ viewport: vp });
    await p2.goto(URL);
    await p2.getByText(/Tap to start a 5-question drill/).waitFor();
    // drill on an NVR topic via the explorer map
    await p2.getByLabel('Matrices (Grids): practise').click();
    await p2.getByRole('radio').first().waitFor();
    const box = await p2.locator('svg[role=img]').first().boundingBox();
    log(`${name}: first NVR figure ${Math.round(box.width)}×${Math.round(box.height)}px`);
    await p2.screenshot({ path: `${OUT}/14-nvr-${name}.png`, fullPage: true });
    await p2.close();
  }

  log('errors:', errors.length ? errors : 'none');
  await browser.close();
})().catch((e) => { console.error('E2E FAILED', e); process.exit(1); });
