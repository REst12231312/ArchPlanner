import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Тестовые значения для временной БД, которая удаляется после прогона.
const PASSWORD = 'correct-horse-battery';

test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

test('телефон: меню, экраны без горизонтальной прокрутки, редактор с выдвижной панелью', async ({
  page,
}) => {
  await page.goto('/register');
  await page.getByLabel('Название компании', { exact: true }).fill('Мобильный магазин');
  await page.getByLabel('Ваше имя', { exact: true }).fill('Менеджер Телефон');
  await page.getByLabel('Email', { exact: true }).fill(`mobile-${Date.now()}@example.test`);
  await page.getByLabel('Пароль (от 10 символов)', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Создать компанию' }).click();
  await page.getByRole('heading', { name: /Здравствуйте/ }).waitFor();

  const projectId = await page.evaluate(async () => {
    const me = await (await fetch('/api/v1/me')).json();
    const send = async (path: string, body: unknown, method = 'POST') =>
      (
        await fetch(`/api/v1${path}`, {
          method,
          headers: { 'X-CSRF-Token': me.csrfToken, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      ).json();
    const products: string[] = [];
    for (const [name, price] of [
      ['Дуб мобильный', 13200],
      ['Орех мобильный', 15400],
    ] as const) {
      const { product } = await send('/products', {
        name,
        category: 'laminate',
        priceMinor: price * 100,
        saleUnit: 'pack',
        packAreaM2: 2.4,
        defaultWastePercent: 10,
      });
      products.push(product.id);
    }
    const { customer } = await send('/customers', {
      name: 'Клиент с очень длинным названием фирмы',
    });
    const { project } = await send('/projects', { customerId: customer.id, name: 'Гостиная' });
    await send(`/projects/${project.id}/rooms`, {
      name: 'Гостиная',
      lengthM: 5,
      widthM: 4,
      heightM: 2.7,
    });
    return project.id as string;
  });

  await test.step('ни один экран не шире телефона и проходит проверку доступности', async () => {
    const screens = [
      '/',
      '/projects',
      '/catalog',
      '/customers',
      '/proposals',
      '/settings/profile',
      `/projects/${projectId}`,
    ];
    for (const url of screens) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${url}: горизонтальная прокрутка`).toBeLessThanOrEqual(0);
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(
        result.violations.map((v) => `${url}: ${v.id}`),
        url,
      ).toEqual([]);
    }
  });

  await test.step('меню выдвигается и закрывается само после перехода', async () => {
    await page.goto('/');
    const sidebar = page.getByRole('navigation', { name: 'Разделы' });
    await expect(sidebar).toBeHidden();
    await page.getByRole('button', { name: 'Меню' }).click();
    await expect(sidebar).toBeVisible();
    await sidebar.getByRole('link', { name: 'Каталог', exact: true }).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(sidebar).toBeHidden();
  });

  await test.step('редактор: сцена занимает экран, покрытие выбирается из выдвижной панели', async () => {
    await page.goto(`/projects/${projectId}/studio`);
    await expect(page.locator('canvas')).toBeVisible();
    const toolbar = await page.locator('.toolbar').boundingBox();
    expect(toolbar?.height ?? 999).toBeLessThan(80);
    const scene = await page.locator('.scene').boundingBox();
    expect(scene?.height ?? 0).toBeGreaterThan(350);

    const catalog = page.getByRole('complementary', { name: 'Каталог покрытий' });
    await expect(catalog).toBeHidden();
    await page.getByRole('button', { name: 'Панель покрытий' }).click();
    await catalog.getByRole('button', { name: /Орех мобильный/ }).click();
    await page.getByRole('button', { name: 'Панель покрытий' }).click();
    await expect(page.locator('.save-state')).toHaveText('Сохранено');

    const variants = page.getByRole('region', { name: 'Варианты для сравнения' });
    await expect(variants.getByRole('button', { name: /^Орех мобильный/ })).toContainText('₸');
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
