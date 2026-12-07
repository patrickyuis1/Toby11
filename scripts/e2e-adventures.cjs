// End-to-end check for the home-screen adventures: six topic buttons, warm-up with Word Vault
// flashback, area sessions (incl. Explorer tables/maps), Book Log flow, badges and the parent Reading tab.
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || '/tmp/claude-0/shots';
const URL = process.env.APP_URL || 'http://localhost:4173/';
const log = (...a) => console.log('•', ...a);
const fail = (m) => { console.error('FAIL', m); process.exitCode = 1; };

async function playThrough(page, max = 40) {
  let n = 0;
  for (let guard = 0; guard < max * 4; guard++) {
    if (await page.getByText('Let’s go!').isVisible().catch(() => false)) { await page.getByText('Let’s go!').click(); continue; }
    if (await page.getByText('Skip break').isVisible().catch(() => false)) { await page.getByText('Skip break').click(); continue; }
    if (await page.getByText(/Adventure complete, |Warm-up done, /).isVisible().catch(() => false)) return n;
    if (await page.getByText('I remember it!').isVisible().catch(() => false)) { await page.getByText('I remember it!').click(); continue; }
    const radios = page.getByRole('radio');
    if (!(await radios.count())) { await page.waitForTimeout(100); continue; }
    await radios.nth(n % 5).click();
    await page.getByRole('button', { name: /Check answer/ }).click();
    n++;
    await page.getByRole('button', { name: /^(Next|Finish)/ }).click();
  }
  return n;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL);
  await page.getByText('Choose your adventure').waitFor();
  const buttons = ['5-Min Mixed Warm-Up', 'Reading & Inference', 'Word Power & Grammar', 'Maths Skills & Puzzles', 'Explorer Challenge (KS2)', 'Book Log'];
  for (const b of buttons) if (!(await page.getByRole('button', { name: new RegExp('^' + b.replace(/[()&+]/g, '.')) }).count())) fail('missing home button ' + b);
  log('six adventure buttons present');
  const today = await page.locator('section:has-text("Today is")').first().innerText();
  log('today card:', today.split('\n').slice(0, 3).join(' | '));
  await page.screenshot({ path: `${OUT}/a01-home.png`, fullPage: true });
  const body = await page.locator('body').innerText();
  if (/overdue|falling behind|missed/i.test(body)) fail('home mentions overdue/behind/missed');

  // ---- Book Log (new book, 20+ mins, a word, prediction discussed)
  await page.getByRole('button', { name: /^Book Log/ }).click();
  await page.getByLabel('New book title').fill('The Iron Man');
  await page.getByText('20+ mins').click();
  await page.screenshot({ path: `${OUT}/a02-booklog-stamina.png`, fullPage: true });
  await page.getByRole('button', { name: /^Next/ }).click();
  await page.getByLabel('Interesting word').fill('colossal');
  await page.getByText('Sentence clues').click();
  await page.getByLabel('Meaning (optional)').fill('really huge');
  await page.screenshot({ path: `${OUT}/a03-word-detective.png`, fullPage: true });
  await page.getByRole('button', { name: /Save to Word Vault/ }).click();
  const q = await page.locator('h2').filter({ hasText: /\?/ }).first().innerText();
  log('detective question:', q);
  await page.getByRole('button', { name: /Discussed with Parent/ }).click();
  await page.getByLabel('Short answer (optional)').fill('The Iron Man will help the farmer');
  await page.screenshot({ path: `${OUT}/a04-detective.png`, fullPage: true });
  await page.getByRole('button', { name: /Save my Book Log/ }).click();
  await page.getByText('Book Log saved!').waitFor();
  const saved = await page.locator('section.animate-pop').innerText();
  log('book log saved:', saved.replace(/\n/g, ' | ').slice(0, 300));
  await page.screenshot({ path: `${OUT}/a05-booklog-done.png`, fullPage: true });
  await page.getByRole('button', { name: 'Back to base camp' }).click();

  // ---- Next day: the routine should suggest an App Day, and the word should resurface in the warm-up
  await page.clock.install({ time: Date.now() + 26 * 3600 * 1000 });
  await page.reload();
  await page.getByText('Choose your adventure').waitFor();
  log('tomorrow today-card:', (await page.locator('section:has-text("Today is")').first().innerText()).split('\n').slice(0, 2).join(' | '));
  await page.getByRole('button', { name: /^5-Min Mixed Warm-Up/ }).click();
  await page.getByText('Word Vault Flashback').waitFor();
  log('flashback word:', await page.locator('.text-5xl').first().innerText());
  await page.getByText('Peek at my note').click();
  await page.screenshot({ path: `${OUT}/a06-flashback.png`, fullPage: true });
  const wn = await playThrough(page);
  log('warm-up questions answered:', wn);
  if (wn < 5 || wn > 6) fail('warm-up should have 5–6 questions');
  await page.screenshot({ path: `${OUT}/a07-warmup-done.png`, fullPage: true });
  await page.getByText('Back to base camp').click();

  // ---- Each learning area
  for (const [btn, shot] of [['Reading & Inference', 'reading'], ['Word Power & Grammar', 'wordpower'], ['Maths Skills & Puzzles', 'maths'], ['Explorer Challenge (KS2)', 'explorer']]) {
    await page.getByRole('button', { name: new RegExp('^' + btn.replace(/[()&+]/g, '.')) }).click();
    await page.getByText('Let’s go!').click().catch(() => {});
    await page.getByRole('radio').first().waitFor();
    const chips = await page.locator('.card .chip').allInnerTexts();
    const hasTable = await page.locator('figure table').count();
    const hasPassage = await page.locator('button:has(svg.lucide-book-open)').count();
    log(`${btn}: first question tags [${chips.slice(0, 2).join(', ')}] table=${hasTable} passage=${hasPassage}`);
    await page.screenshot({ path: `${OUT}/a08-${shot}.png`, fullPage: true });
    if (shot === 'explorer') {
      // play the whole Explorer session and capture any table/map question
      let shotTaken = false;
      for (let i = 0; i < 40; i++) {
        if (await page.getByText('Let’s go!').isVisible().catch(() => false)) { await page.getByText('Let’s go!').click(); continue; }
        if (await page.getByText(/Adventure complete, /).isVisible().catch(() => false)) break;
        if (!(await page.getByRole('radio').count())) { await page.waitForTimeout(100); continue; }
        if (!shotTaken && (await page.locator('figure table').count())) { await page.screenshot({ path: `${OUT}/a09-explorer-table.png`, fullPage: true }); shotTaken = true; }
        await page.getByRole('radio').nth(1).click();
        await page.getByRole('button', { name: /Check answer/ }).click();
        await page.getByRole('button', { name: /^(Next|Finish)/ }).click();
      }
      log('explorer table/map seen:', shotTaken);
      await page.getByText(/Adventure complete, /).waitFor();
      await page.screenshot({ path: `${OUT}/a10-explorer-summary.png`, fullPage: true });
      await page.getByText('Back to base camp').click();
    } else {
      await page.getByLabel('Leave session').click();
    }
  }

  // ---- Badges & Word Vault views
  await page.getByRole('button', { name: /^Badges/ }).click();
  await page.getByText('Story Detective').waitFor();
  const earned = await page.getByText('Earned ⭐').count();
  log('badges earned so far:', earned);
  await page.screenshot({ path: `${OUT}/a11-badges.png`, fullPage: true });
  await page.getByLabel('Back').click();
  await page.getByRole('button', { name: /Word Vault/ }).click();
  await page.getByText('colossal').waitFor();
  await page.screenshot({ path: `${OUT}/a12-word-vault.png`, fullPage: true });
  await page.getByLabel('Back').click();
  await page.screenshot({ path: `${OUT}/a13-home-after.png`, fullPage: true });

  // ---- Parent Reading & Routine tab
  await page.getByLabel('Parent hub').click();
  for (const d of '1234') await page.getByLabel(`Digit ${d}`).click();
  await page.getByRole('button', { name: 'Reading & Routine' }).click();
  await page.getByText('Book Log history').waitFor();
  await page.getByText('Fixed weekly plan').click();
  await page.screenshot({ path: `${OUT}/a14-parent-reading.png`, fullPage: true });
  log('parent tab shows word:', await page.getByText('colossal').count() > 0);
  await page.getByRole('button', { name: /Lock & return/ }).click();

  // ---- Phone layout
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p2.goto(URL);
  await p2.getByText('Choose your adventure').waitFor();
  await p2.screenshot({ path: `${OUT}/a15-home-phone.png`, fullPage: true });
  await p2.close();

  log('errors:', errors.length ? errors : 'none');
  if (errors.length) process.exitCode = 1;
  await browser.close();
})().catch((e) => { console.error('E2E FAILED', e); process.exit(1); });
