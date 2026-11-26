const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const page = await b.newPage();
  await page.goto('http://localhost:4173/');
  await page.getByLabel('Parent hub').click();
  for (const d of '1234') await page.getByLabel(`Digit ${d}`).click();
  await page.getByRole('button', { name: 'Import Papers' }).click();
  await page.locator('input[type=file][accept*=".pdf"]').first().setInputFiles(process.argv[2]);
  await page.getByText(/Check and tag \d+ questions/).waitFor({ timeout: 30000 });
  require('fs').writeFileSync('/tmp/claude-0/pdf-dump.txt', await page.locator('#raw').inputValue());
  await b.close();
})();
