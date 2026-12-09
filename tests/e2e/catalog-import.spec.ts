import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Тестовые значения для временной БД, которая удаляется после прогона.
const PASSWORD = 'correct-horse-battery';

const csv = (rows: string[]) =>
  Buffer.from('﻿Название;Артикул;Категория;Единица;Цена;Площадь упаковки\r\n' + rows.join('\r\n'));

test('каталог: типовой каталог и импорт из CSV', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Название компании', { exact: true }).fill('Магазин импорта');
  await page.getByLabel('Ваше имя', { exact: true }).fill('Владелец Импорта');
  await page.getByLabel('Email', { exact: true }).fill(`import-${Date.now()}@example.test`);
  await page.getByLabel('Пароль (от 10 символов)', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Создать компанию' }).click();
  await page.getByRole('heading', { name: /Здравствуйте/ }).waitFor();

  // Пустой каталог предлагает быстрый старт.
  await page.getByRole('link', { name: 'Каталог', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Быстрый старт' })).toBeVisible();
  await page.getByRole('button', { name: 'Добавить типовой каталог' }).click();
  await expect(page.getByText('Найдено товаров: 19')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Быстрый старт' })).toHaveCount(0);

  // Импорт: файл с ошибкой ничего не создаёт и называет строку.
  await page.getByRole('link', { name: 'Импорт CSV' }).click();
  await expect(page.getByRole('heading', { name: 'Импорт товаров из CSV' })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations).toEqual([]);

  await page.getByLabel('Файл CSV').setInputFiles({
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: csv(['Плохая цена;IMP-1;Ламинат;Упаковка;много;2,4']),
  });
  await expect(page.getByText('Цена: ожидается число')).toBeVisible();
  await expect(page.getByRole('button', { name: /Импортировать/ })).toHaveCount(0);

  // Исправленный файл проверяется и импортируется.
  await page.getByLabel('Файл CSV').setInputFiles({
    name: 'good.csv',
    mimeType: 'text/csv',
    buffer: csv([
      'Дуб из таблицы;IMP-1;Ламинат;Упаковка;12 500;2,4',
      'Паркет из таблицы;IMP-2;Паркет;м²;24500;',
    ]),
  });
  await expect(page.getByText('Проверка файла: создать 2, обновить 0, ошибок 0.')).toBeVisible();
  await page.getByRole('button', { name: 'Импортировать 2 шт.' }).click();
  await expect(page.getByText('Готово. Создано: 2, обновлено: 0, с ошибками: 0.')).toBeVisible();

  await page.getByRole('link', { name: 'Открыть каталог' }).click();
  await expect(page.getByText('Найдено товаров: 21')).toBeVisible();
  await expect(page.getByText('Дуб из таблицы')).toBeVisible();
});
