import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Тестовые значения для временной БД, которая удаляется после прогона.
const PASSWORD = 'correct-horse-battery';

// Анимации выключены: контраст проверяется на конечных цветах, а не на полупрозрачных кадрах.
test.use({ reducedMotion: 'reduce', colorScheme: 'light' });
test.setTimeout(180_000);

const seed = (page: Page) =>
  page.evaluate(async () => {
    const me = await (await fetch('/api/v1/me')).json();
    const send = async (path: string, body: unknown, method = 'POST') => {
      const res = await fetch(`/api/v1${path}`, {
        method,
        headers: { 'X-CSRF-Token': me.csrfToken, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(`${path} ${JSON.stringify(json)}`);
      return json;
    };
    await send(
      '/company',
      { bin: '000000000000', address: 'г. Алматы, тестовый адрес, 1', phone: '+7 700 000 00 00' },
      'PATCH',
    );
    await send('/products/starter', {});
    const list = await (await fetch('/api/v1/products?limit=3')).json();
    const product = list.items[0].id as string;
    const { customer } = await send('/customers', { name: 'Алия', phone: '+7 701 111 22 33' });
    const { project } = await send('/projects', { customerId: customer.id, name: 'Гостиная' });
    const { room } = await send(`/projects/${project.id}/rooms`, {
      name: 'Гостиная',
      lengthM: 5,
      widthM: 4,
      heightM: 2.7,
    });
    await send(
      `/rooms/${room.id}/design`,
      {
        version: room.version,
        designJson: {
          ...room.designJson,
          floor: { productId: product, textureScale: [1, 1], rotationDeg: 0 },
          variants: [product],
        },
      },
      'PUT',
    );
    const { estimate } = await send(`/projects/${project.id}/estimates`, {
      roomId: room.id,
      productId: product,
    });
    const { quote } = await send(`/projects/${project.id}/quotes`, {
      estimateId: estimate.id,
      discountPercent: 0,
      extras: [],
      terms: '',
    });
    return { project: project.id as string, product, quote: quote.id as string };
  });

test('тёмная тема и английский язык: переключение, сохранение и доступность', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Название компании', { exact: true }).fill('Тёмный магазин');
  await page.getByLabel('Ваше имя', { exact: true }).fill('Владелец Темы');
  await page.getByLabel('Email', { exact: true }).fill(`theme-${Date.now()}@example.test`);
  await page.getByLabel('Пароль (от 10 символов)', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Создать компанию' }).click();
  await page.getByRole('heading', { name: /Здравствуйте/ }).waitFor();
  const ids = await seed(page);

  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');

  // Быстрая кнопка в меню и выбор в настройках меняют тему и сохраняют её после перезагрузки.
  await page.getByRole('button', { name: 'Включить тёмную тему' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(5, 8, 11)');

  await page.goto('/settings/interface');
  await page.getByLabel('Тема оформления').selectOption('light');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByLabel('Тема оформления').selectOption('dark');

  // Все основные экраны в тёмной теме проходят проверку контраста и доступности.
  const screens = [
    '/',
    '/projects',
    `/projects/${ids.project}`,
    `/projects/${ids.project}/studio`,
    `/projects/${ids.project}/estimate`,
    `/quotes/${ids.quote}`,
    '/proposals',
    '/catalog',
    `/catalog/${ids.product}`,
    '/catalog/import',
    '/customers',
    '/settings/profile',
    '/settings/shop',
    '/settings/quotes',
    '/settings/team',
    '/settings/interface',
  ];
  const violations: string[] = [];
  for (const url of screens) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    for (const v of result.violations) {
      violations.push(`${url}: ${v.id} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    }
  }
  expect(violations).toEqual([]);

  // Английский: подписи, язык документа и сохранение выбора.
  await page.goto('/settings/interface');
  await page.getByLabel('Язык').selectOption('en');
  await expect(page.getByRole('heading', { name: 'Interface' })).toBeVisible();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'Catalog', exact: true })).toBeVisible();
  await page.reload();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('Theme', { exact: true })).toHaveValue('dark');

  const english: string[] = [];
  for (const url of ['/', '/projects', '/catalog', `/projects/${ids.project}/studio`]) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    for (const v of result.violations) english.push(`${url}: ${v.id}`);
    // Интерфейсные подписи (кроме данных пользователя) не остаются русскими.
    const chrome = await page
      .locator('nav, h1, h2, header, .toolbar, .heading button, .heading a')
      .allInnerTexts();
    const leaked = chrome.join('\n').match(/[А-Яа-яЁё]{3,}/g) ?? [];
    expect(leaked.filter((w) => !/Гостиная|Алия|Владелец|Темы|Тёмный|магазин/.test(w))).toEqual([]);
  }
  expect(english).toEqual([]);

  // Возврат на русский.
  await page.goto('/settings/interface');
  await page.getByLabel('Language', { exact: true }).selectOption('ru');
  await expect(page.getByRole('heading', { name: 'Интерфейс' })).toBeVisible();
});
