// Run with the local frontend: npm exec vite -- --host 127.0.0.1
// Install Playwright without changing dependencies: npm install --no-save --package-lock=false playwright
// npx playwright install chromium
// APP_URL=http://127.0.0.1:5173 node --test scripts/pyq-save.browser.test.mjs
// Optional: PLAYWRIGHT_MODULE and CHROME_BIN for a separately installed browser tool.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const appUrl = process.env.APP_URL || 'http://127.0.0.1:5173';
const subjects = [
  { id: 'net', code: 'NET', name: 'Networks' },
  { id: 'db', code: 'DB', name: 'Databases' }
];
const question = 'Explain database normalization with a worked example.';
let browser;

before(async () => {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    args: ['--disable-dev-shm-usage', '--disable-gpu']
  });
});
after(async () => browser?.close());

async function openForm(page, responses) {
  const submitted = [];
  const questions = [];
  let refreshes = 0;
  let importanceRefreshes = 0;
  // Route every API call to a deterministic local fixture, and block requests
  // outside the local frontend. No Firebase login, Gemini or data store is used.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(appUrl).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/subjects') return route.fulfill({ json: subjects });
    if (url.pathname === '/api/coverage') return route.fulfill({ json: {
      overall_percentage: 0, grounded_count: 0, partial_count: 0,
      needs_review_count: 0, missing_count: 0, total_topics: 0, modules: []
    } });
    if (url.pathname === '/api/pyqs' && route.request().method() === 'POST') {
      const payload = route.request().postDataJSON();
      submitted.push(payload);
      const outcome = responses.shift();
      if (outcome === '400') return route.fulfill({ status: 400, json: { error: 'private server diagnostics' } });
      if (outcome === '500') return route.fulfill({ status: 500, body: '<html>private server diagnostics</html>', contentType: 'text/html' });
      if (outcome === 'offline') return route.abort('internetdisconnected');
      questions.push({ id: `q-${questions.length + 1}`, topic_id: 'topic1', difficulty: 'medium', ...payload });
      return route.fulfill({ status: 201, json: questions.at(-1) });
    }
    if (url.pathname === '/api/pyqs') {
      if (url.searchParams.get('subjectId') === 'db') refreshes++;
      return route.fulfill({ json: questions.filter(q => q.subject_id === url.searchParams.get('subjectId')) });
    }
    if (url.pathname === '/api/importance') importanceRefreshes++;
    return route.fulfill({ json: [] });
  });
  await page.goto(appUrl);
  await page.getByRole('button', { name: 'PYQ Exam Paper' }).click();
  const form = page.locator('#pyq-manager form');
  await form.waitFor();
  const text = form.locator('textarea');
  const year = form.locator('select').nth(0);
  const marks = form.locator('select').nth(1);
  const subject = page.locator('#pyq-manager select').nth(2);
  const refreshed = page.waitForResponse(r => r.url().includes('/api/pyqs?subjectId=db'));
  await subject.selectOption('db');
  await refreshed;
  await page.getByText('No past questions loaded yet.', { exact: true }).waitFor();
  await year.selectOption('2023');
  await marks.selectOption('6');
  const submit = form.getByRole('button', { name: 'Map & Recalculate Importance' });
  const error = form.getByRole('alert');
  return { submitted, text, year, marks, subject, submit, error, counts: () => ({ refreshes, importanceRefreshes }) };
}

describe('PYQ submission recovery', () => {
  for (const failure of ['400', '500', 'offline']) {
    it(`keeps draft after ${failure} and saves exactly once on retry`, async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
      try {
        const fields = await openForm(page, [failure, 'success']);
        const countsBefore = fields.counts();
        await fields.text.fill(question);
        await fields.submit.click();
        await fields.error.waitFor({ timeout: 2000 });
        const message = await fields.error.innerText();
        assert.match(message, /try again|retry/i);
        assert.doesNotMatch(message, /private server diagnostics|<html>/);
        assert.equal(await fields.text.inputValue(), question);
        assert.equal(await fields.year.inputValue(), '2023');
        assert.equal(await fields.marks.inputValue(), '6');
        assert.equal(await fields.subject.inputValue(), 'db');
        assert.deepEqual(fields.counts(), countsBefore);
        await fields.submit.click();
        const savedQuestion = page.locator('#pyq-manager p').filter({ hasText: question });
        await savedQuestion.waitFor();
        await page.waitForFunction(() => document.querySelector('#pyq-manager form')?.getAttribute('aria-busy') === 'false');
        assert.equal(await savedQuestion.count(), 1);
        assert.equal(await fields.text.inputValue(), '');
        assert.equal(await fields.error.count(), 0);
        assert.equal(fields.submitted.length, 2);
        assert.deepEqual(fields.submitted[0], fields.submitted[1]);
        assert.deepEqual(fields.submitted[1], { subject_id: 'db', year: 2023, question_text: question, marks: 6 });
        assert.deepEqual(fields.counts(), { refreshes: countsBefore.refreshes + 1, importanceRefreshes: countsBefore.importanceRefreshes + 1 });
      } finally {
        await page.close();
      }
    });
  }
  it('does not send a whitespace-only question', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    try {
      const fields = await openForm(page, ['success']);
      await fields.text.fill('  \n   ');
      await fields.submit.click();
      await fields.error.waitFor({ timeout: 2000 });
      assert.equal(fields.submitted.length, 0);
      assert.match(await fields.error.innerText(), /enter.*question/i);
    } finally {
      await page.close();
    }
  });
});
