import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const finding = (page: Page) => page.getByRole('heading', { level: 1 });
const share = async (page: Page) => Number(/(\d+)%/.exec(await finding(page).innerText())?.[1]);
const suggestions = (page: Page) => page.locator('.suggestions li button');

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  test.info().annotations.push({ type: 'problems', description: '' });
  (page as Page & { problems?: string[] }).problems = problems;
  await page.goto('/');
  await expect(finding(page)).toContainText('%');
});

test.afterEach(({ page }) => {
  expect((page as Page & { problems?: string[] }).problems).toEqual([]);
});

test('a suggestion gives what it promises, and undo takes it back', async ({ page }) => {
  const before = await share(page);
  const first = suggestions(page).first();
  const promised = Number(/(\d+)%/.exec(await first.locator('.gain').innerText())![1]);
  expect(promised).toBeGreaterThan(before);
  await first.click();
  await expect(finding(page)).toContainText(` ${promised}%`);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(finding(page)).toContainText(` ${before}%`);
});

test('the two pictures differ: the model gets fewer pixels', async ({ page }) => {
  const width = (name: RegExp) =>
    page.getByRole('img', { name }).evaluate((canvas: HTMLCanvasElement) => canvas.width);
  await expect.poll(() => width(/as the model gets it/)).toBeLessThan(200);
  const model = await width(/as the model gets it/);
  await expect.poll(() => width(/records it/)).toBeGreaterThan(model * 4);
  const colours = await page
    .getByRole('img', { name: /as the model gets it/ })
    .evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      return new Set(Array.from({ length: data.length / 4 }, (_, i) => data[i * 4])).size;
    });
  expect(colours).toBeGreaterThan(10);
});

test('settings change the result and survive a reload', async ({ page }) => {
  const before = await share(page);
  await page.getByRole('button', { name: '1920', exact: true }).click();
  await expect.poll(() => share(page)).toBeGreaterThan(before);
  const after = await share(page);
  await page.reload();
  await expect.poll(() => share(page)).toBe(after);
});

test('a camera can be added, set by typing and removed', async ({ page }) => {
  await page.getByRole('button', { name: 'Add camera' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Camera 2');
  const height = page.getByRole('spinbutton', { name: 'Height' });
  await height.fill('7.5');
  await height.blur();
  await expect(height).toHaveValue('7.5');
  await height.fill('900');
  await height.blur();
  await expect(height).toHaveValue('30');
  await page.getByRole('button', { name: 'Remove Camera 2' }).click();
  await expect(page.getByRole('button', { name: 'Camera 2', exact: true })).toHaveCount(0);
});

test('a saved plan opens again', async ({ page }) => {
  await page.getByLabel('Start from an example').selectOption('Shop floor');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('shop-floor.pixelreach.json');
  const path = await file.path();
  await page.getByLabel('Start from an example').selectOption('Car park');
  await expect(finding(page)).toContainText('cars');
  await page.getByLabel('Open a plan').setInputFiles(path);
  await expect(page.getByLabel('Name of this plan')).toHaveValue('Shop floor');
  await expect(finding(page)).toContainText('people');
});

test('a wrong file is refused and the plan stays', async ({ page }) => {
  await page.getByLabel('Open a plan').setInputFiles({
    name: 'other.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"a":1}'),
  });
  await expect(page.getByRole('alert')).toContainText('not a Pixelreach file');
  await expect(page.getByLabel('Name of this plan')).toHaveValue('Loading yard');
});

test('nothing is cut off sideways', async ({ page }) => {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
});

test('has no accessibility faults that a scanner can find', async ({ page }) => {
  await expect(suggestions(page).first()).toBeVisible();
  await page.getByText('Sizes, limits and site').click();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile);

  test('the sample target can be dragged in the plan from above', async ({ page }) => {
    await page.getByRole('button', { name: 'From above' }).click();
    const distance = page.locator('.facts dd').first();
    const before = await distance.innerText();
    const canvas = page.locator('.site-view canvas');
    const area = (await canvas.boundingBox())!;
    // The site is 48 by 32 m and fills 90% of the tighter side.
    const scale = Math.min((area.width * 0.9) / 48, (area.height * 0.9) / 32);
    const at = (x: number, y: number) =>
      [
        area.x + area.width / 2 + (x - 24) * scale,
        area.y + area.height / 2 - (y - 16) * scale,
      ] as const;
    await page.mouse.move(...at(26, 12));
    await page.mouse.down();
    await page.mouse.move(...at(27, 14), { steps: 4 });
    await page.mouse.move(...at(28, 20), { steps: 6 });
    await page.mouse.up();
    await expect(distance).not.toHaveText(before);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(distance).toHaveText(before);
  });

  test('a copied link holds the plan', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByLabel('Start from an example').selectOption('Car park');
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('status')).toContainText('Link copied');
    const link = await page.evaluate(() => navigator.clipboard.readText());
    const other = await context.newPage();
    await other.goto(link);
    await other.reload();
    await expect(other.getByLabel('Name of this plan')).toHaveValue('Car park');
    expect(other.url()).not.toContain('#p=');
  });
});
