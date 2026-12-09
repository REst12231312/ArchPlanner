import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Тестовые значения для временной БД, которая удаляется после прогона.
const PASSWORD = 'correct-horse-battery';
const TEMPORARY = 'temporary-password-1';
const run = Date.now();
const OWNER = `owner-${run}@example.test`;
const MANAGER = `manager-${run}@example.test`;

// PNG 8×8 для текстуры пола.
const TEXTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWNYUe2PFTEMLQkAOyRcgePzKfcAAAAASUVORK5CYII=',
  'base64',
);

/** Собирает ошибки страницы: сценарий не должен проходить «сквозь» них. */
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // 401 до входа — ожидаемый ответ GET /me.
    if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text());
  });
  return errors;
};

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const violations: string[] = [];

/** Автоматическая проверка доступности (WCAG 2 A/AA): контраст, подписи полей, роли. */
const checkA11y = async (page: Page, screen: string) => {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  for (const v of result.violations) {
    violations.push(`${screen}: ${v.id} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  }
};

const money = (text: string) => new RegExp(text.replace(/ /g, '\\s'));

const login = async (page: Page, email: string, password: string) => {
  await page.goto('/login');
  await field(page, 'Email').fill(email);
  await field(page, 'Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
};

test.describe.configure({ mode: 'serial' });

test('основной путь: от регистрации магазина до PDF', async ({ page }) => {
  const errors = watchErrors(page);

  await test.step('регистрация компании', async () => {
    await page.goto('/register');
    await checkA11y(page, 'регистрация');
    await field(page, 'Название компании').fill('E2E Паркет');
    await field(page, 'Ваше имя').fill('Владелец E2E');
    await field(page, 'Email').fill(OWNER);
    await field(page, 'Пароль (от 10 символов)').fill(PASSWORD);
    await page.getByRole('button', { name: 'Создать компанию' }).click();
    await expect(page.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();
  });

  await test.step('реквизиты', async () => {
    await page.getByRole('link', { name: 'Настройки', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Разделы настроек' })
      .getByRole('link', { name: 'Магазин' })
      .click();
    await checkA11y(page, 'реквизиты');
    await field(page, 'БИН/ИИН').fill('000000000000');
    await field(page, 'Адрес').fill('г. Алматы, тестовый адрес');
    await field(page, 'Телефон').fill('+7 700 000 00 00');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Реквизиты сохранены')).toBeVisible();
    await expect(field(page, 'БИН/ИИН')).toHaveValue('000000000000');

    // Условия по умолчанию подставятся в каждое новое предложение.
    await page
      .getByRole('navigation', { name: 'Разделы настроек' })
      .getByRole('link', { name: 'Предложения' })
      .click();
    await field(page, 'Срок действия предложения, дней').fill('30');
    await page.getByLabel('Условия по умолчанию').fill('Оплата 100 % при заказе');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Настройки предложений сохранены')).toBeVisible();
    await checkA11y(page, 'настройки');
  });

  await test.step('товар с текстурой', async () => {
    await page.goto('/catalog/new');
    await checkA11y(page, 'новый товар');
    await field(page, 'Название').fill('Дуб E2E');
    await field(page, 'Цена за единицу продажи, ₸').fill('13200');
    await field(page, 'Площадь упаковки, м²').fill('2,4');
    await field(page, 'Запас по умолчанию, %').fill('10');
    await field(page, 'Текстура пола').setInputFiles({
      name: 'texture.png',
      mimeType: 'image/png',
      buffer: TEXTURE,
    });
    await expect(page.getByRole('img', { name: 'Текстура пола' })).toBeVisible();
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Товар создан')).toBeVisible();
  });

  await test.step('клиент, проект и комната', async () => {
    await page.goto('/customers');
    await checkA11y(page, 'клиенты');
    await field(page, 'Имя или название').fill('Клиент E2E');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await page.getByRole('link', { name: 'Клиент E2E' }).click();
    await field(page, 'Название проекта').fill('Гостиная E2E');
    await page.getByRole('button', { name: 'Создать проект' }).click();
    await field(page, 'Длина, м').fill('5');
    await field(page, 'Ширина, м').fill('4');
    await field(page, 'Высота, м').fill('2,7');
    await page.getByRole('button', { name: 'Создать комнату' }).click();
    await expect(page).toHaveURL(/\/studio$/);
  });

  await test.step('покрытие, автосохранение и восстановление', async () => {
    await expect(page.locator('canvas')).toBeVisible();
    const catalog = page.getByRole('complementary', { name: 'Каталог покрытий' });
    await catalog.getByRole('button', { name: /Дуб E2E/ }).click();
    await expect(page.locator('.save-state')).toHaveText('Сохранено');
    await expect(page.locator('aside .total')).toContainText(money('132 000 ₸'));
    await checkA11y(page, 'room studio');
    // Выбранное покрытие появилось среди вариантов со своей суммой.
    const variants = page.getByRole('region', { name: 'Варианты для сравнения' });
    await expect(variants.getByRole('button', { name: /Дуб E2E/ }).first()).toContainText(
      money('132 000 ₸'),
    );

    // Отмена убирает покрытие, повтор возвращает — и то и другое сохраняется.
    await page.getByRole('button', { name: 'Отменить' }).click();
    await expect(variants.getByRole('button', { name: /Дуб E2E/ })).toHaveCount(0);
    await expect(page.locator('.save-state')).toHaveText('Сохранено');
    await page.keyboard.press('Control+y');
    await expect(variants.getByRole('button', { name: /Дуб E2E/ }).first()).toBeVisible();
    await expect(page.locator('.save-state')).toHaveText('Сохранено');

    for (const view of ['От входа', 'Сверху', '2D-план', 'Общий вид']) {
      await page.getByRole('button', { name: view, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Показ клиенту' }).click();
    await expect(catalog).toHaveCount(0);
    await checkA11y(page, 'показ клиенту');
    await page.keyboard.press('Escape');
    await expect(catalog).toBeVisible();

    await page.reload();
    await expect(catalog.getByRole('button', { name: /Дуб E2E/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  await test.step('смета', async () => {
    await page.getByRole('button', { name: 'Смета', exact: true }).click();
    await expect(page.getByText('Упаковок (округлено вверх)')).toBeVisible();
    await checkA11y(page, 'смета');
    await page.getByRole('button', { name: 'Сохранить смету' }).click();
    await expect(page.getByText('Смета № 1 сохранена')).toBeVisible();
  });

  await test.step('коммерческое предложение и PDF', async () => {
    await page.getByRole('link', { name: 'Создать предложение', exact: true }).click();
    await checkA11y(page, 'предложение');
    await expect(page.getByLabel(/Условия/)).toHaveValue('Оплата 100 % при заказе');
    await page.getByRole('button', { name: 'Выпустить предложение' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Скачать PDF' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('КП-000001.pdf');
    const content = await readFile(await download.path());
    expect(content.subarray(0, 5).toString()).toBe('%PDF-');
  });

  await test.step('новая версия со скидкой и доставкой, раздел предложений', async () => {
    await page.getByRole('link', { name: 'Новая версия' }).click();
    await field(page, 'Скидка на материалы, %').fill('10');
    await page.getByRole('button', { name: 'Добавить расход' }).click();
    await field(page, 'Название расхода 1').fill('Доставка');
    await field(page, 'Сумма расхода 1, ₸').fill('5000');
    const paper = page.getByRole('region', { name: 'Предпросмотр' });
    await expect(paper).toContainText(money('123 800 ₸'));
    await checkA11y(page, 'выпуск версии');
    await page.getByRole('button', { name: 'Выпустить предложение' }).click();
    await expect(page.getByRole('heading', { name: 'КП-000002', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Печать' })).toBeVisible();
    await checkA11y(page, 'просмотр предложения');

    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation')).toBeHidden();
    await expect(page.getByRole('article')).toBeVisible();
    await page.emulateMedia({ media: 'screen' });

    await page.getByRole('link', { name: 'Предложения', exact: true }).click();
    await expect(page.getByRole('row', { name: /КП-000002/ })).toContainText('взамен № КП-000001');
    await checkA11y(page, 'предложения');
  });

  await test.step('изменение цены не меняет выпущенное предложение', async () => {
    await page.goto('/catalog');
    await page.getByRole('link', { name: /Дуб E2E/ }).click();
    await field(page, 'Цена за единицу продажи, ₸').fill('15000');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Изменения сохранены')).toBeVisible();

    await page.goto('/projects');
    await page.getByRole('link', { name: 'Гостиная E2E', exact: true }).click();
    await expect(page.getByRole('row', { name: /^КП-000001/ })).toContainText(money('132 000 ₸'));
  });

  await checkA11y(page, 'проект');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();
  await checkA11y(page, 'главная');
  await page.goto('/projects');
  await expect(page.getByRole('link', { name: 'Гостиная E2E', exact: true })).toBeVisible();
  await checkA11y(page, 'проекты');
  await test.step('переименование, копия и архив проекта', async () => {
    await page.getByRole('button', { name: 'Таблица' }).click();
    await page.getByRole('button', { name: 'Переименовать: Гостиная E2E' }).click();
    await field(page, 'Новое название').fill('Зал E2E');
    await page.getByRole('dialog').getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Проект переименован')).toBeVisible();

    await page.getByRole('button', { name: 'Карточки' }).click();
    await page.getByRole('button', { name: 'Дублировать: Зал E2E' }).click();
    await expect(page.getByRole('heading', { name: 'Зал E2E (копия)' })).toBeVisible();

    await page.goto('/projects');
    await page.getByRole('button', { name: 'В архив: Зал E2E (копия)' }).click();
    await checkA11y(page, 'подтверждение архива');
    await page.getByRole('dialog').getByRole('button', { name: 'В архив' }).click();
    await expect(page.getByRole('link', { name: 'Зал E2E (копия)' })).toHaveCount(0);

    await page.goto('/');
    await page.getByRole('link', { name: 'Новый проект' }).click();
    await expect(page.getByRole('dialog', { name: 'Новый проект' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
  await page.goto('/catalog');
  await checkA11y(page, 'каталог');
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('сотрудник меняет временный пароль и не имеет лишних прав', async ({ page, browser }) => {
  await login(page, OWNER, PASSWORD);
  await page.getByRole('link', { name: 'Настройки', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Разделы настроек' })
    .getByRole('link', { name: 'Сотрудники' })
    .click();
  await field(page, 'Имя').fill('Менеджер E2E');
  await field(page, 'Email').fill(MANAGER);
  await field(page, 'Временный пароль (от 10 символов)').fill(TEMPORARY);
  await page.getByRole('button', { name: 'Добавить' }).click();
  await expect(page.getByText('Сотрудник Менеджер E2E добавлен')).toBeVisible();

  const context = await browser.newContext();
  const manager = await context.newPage();
  await login(manager, MANAGER, TEMPORARY);
  await expect(manager.getByRole('heading', { name: 'Смените временный пароль' })).toBeVisible();
  await field(manager, 'Текущий пароль').fill(TEMPORARY);
  await field(manager, 'Новый пароль (от 10 символов)').fill(PASSWORD);
  await field(manager, 'Повторите новый пароль').fill(PASSWORD);
  await manager.getByRole('button', { name: 'Сменить пароль' }).click();

  await expect(manager.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();
  await manager.getByRole('link', { name: 'Настройки', exact: true }).click();
  const tabs = manager.getByRole('navigation', { name: 'Разделы настроек' });
  await expect(tabs.getByRole('link', { name: 'Профиль' })).toBeVisible();
  for (const hidden of ['Магазин', 'Предложения', 'Сотрудники']) {
    await expect(tabs.getByRole('link', { name: hidden })).toHaveCount(0);
  }
  await manager.goto('/settings/shop');
  await expect(manager).toHaveURL(/\/settings\/profile$/);
  await field(manager, 'Ваше имя').fill('Менеджер Новое Имя');
  await manager.getByRole('button', { name: 'Сохранить' }).click();
  await expect(manager.getByText('Менеджер Новое Имя').first()).toBeVisible();
  await manager.goto('/catalog');
  await expect(manager.getByRole('link', { name: 'Добавить товар' })).toHaveCount(0);
  await context.close();
});

test('вход выполняется только с клавиатуры', async ({ page }) => {
  await page.goto('/login');
  await field(page, 'Email').focus();
  await page.keyboard.type(OWNER);
  await page.keyboard.press('Tab');
  await expect(field(page, 'Пароль')).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();
});

test('другая компания не видит данные', async ({ page }) => {
  await page.goto('/register');
  await field(page, 'Название компании').fill('Чужой магазин');
  await field(page, 'Ваше имя').fill('Другой владелец');
  await field(page, 'Email').fill(`other-${run}@example.test`);
  await field(page, 'Пароль (от 10 символов)').fill(PASSWORD);
  await page.getByRole('button', { name: 'Создать компанию' }).click();
  await expect(page.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();

  // Новый магазин видит первые шаги.
  await expect(page.getByRole('heading', { name: 'С чего начать' })).toBeVisible();
  await page.goto('/projects');
  await expect(page.getByText('Проектов пока нет')).toBeVisible();
  await page.goto('/customers');
  await expect(page.getByText('Клиентов пока нет')).toBeVisible();
});
