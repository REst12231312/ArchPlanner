import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
// DejaVu содержит кириллицу, казахские буквы и знак тенге.
const REGULAR = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const BOLD = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');

export interface QuoteDocument {
  number: string;
  /** Номер предложения, взамен которого выпущено это. */
  revisionOf: string | null;
  /** Даты в формате ГГГГ-ММ-ДД. */
  issuedOn: string;
  validUntil: string;
  currency: string;
  company: {
    name: string;
    bin: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
  };
  customer: { name: string; phone: string | null; email: string | null };
  projectName: string;
  managerName: string;
  terms: string | null;
  room: {
    roomName: string;
    lengthM: string;
    widthM: string;
    heightM: string;
    areaM2: string;
    wastePercent: string;
    areaWithWasteM2: string;
    coverageM2: string | null;
  };
  items: {
    name: string;
    sku: string | null;
    quantity: string;
    unit: 'pack' | 'm2';
    priceMinor: number;
    lineTotalMinor: number;
  }[];
  subtotalMinor: number;
  discountPercent: number;
  discountMinor: number;
  extras: { label: string; amountMinor: number }[];
  totalMinor: number;
}

const decimal = (value: string) => value.replace('.', ',');
const date = (iso: string) => iso.split('-').reverse().join('.');

const money = (minor: number, currency: string) =>
  new Intl.NumberFormat('ru-KZ', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / 100);

// Фирменные цвета ArchPlanner.
const INK = '#05080b';
const SLATE = '#0e1a24';
const CYAN = '#00b4f0';
const MUTED = '#56677a';
const LINE = '#e4ebf0';
const SKY = '#f0faff';

const COLUMNS = [
  { title: 'Товар', width: 215, align: 'left' },
  { title: 'Кол-во', width: 75, align: 'right' },
  { title: 'Ед.', width: 35, align: 'left' },
  { title: 'Цена', width: 90, align: 'right' },
  { title: 'Сумма', width: 100, align: 'right' },
] as const;

const LEFT = 40;
const WIDTH = 515;
const BOTTOM = 56;

export const renderQuote = (data: QuoteDocument, logo: Buffer | null): Promise<Buffer> => {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 40, left: LEFT, right: LEFT, bottom: BOTTOM },
    font: REGULAR,
    info: { Title: `Коммерческое предложение ${data.number}`, Author: data.company.name },
    bufferPages: true,
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const text = (value: string, options: { bold?: boolean; size?: number; color?: string } = {}) => {
    doc
      .font(options.bold ? BOLD : REGULAR)
      .fontSize(options.size ?? 10)
      .fillColor(options.color ?? INK)
      .text(value, LEFT, doc.y, { width: WIDTH });
  };
  const gap = () => doc.moveDown(0.8);
  const rule = (color = LINE) => {
    doc
      .moveTo(LEFT, doc.y + 2)
      .lineTo(LEFT + WIDTH, doc.y + 2)
      .lineWidth(0.7)
      .stroke(color);
    doc.y += 8;
  };
  const ensure = (height: number) => {
    if (doc.y + height > doc.page.height - BOTTOM) doc.addPage();
  };

  // Фирменная полоса сверху.
  doc.rect(0, 0, doc.page.width, 8).fill(SLATE);
  doc.rect(0, 8, doc.page.width, 2).fill(CYAN);

  // Шапка: реквизиты слева, логотип магазина справа.
  const top = 34;
  if (logo) doc.image(logo, LEFT + WIDTH - 140, top, { fit: [140, 60], align: 'right' });
  const headerWidth = logo ? WIDTH - 160 : WIDTH;
  doc.font(BOLD).fontSize(16).fillColor(SLATE).text(data.company.name, LEFT, top, {
    width: headerWidth,
  });
  doc.font(REGULAR).fontSize(9).fillColor(MUTED);
  for (const row of [
    data.company.bin && `БИН/ИИН: ${data.company.bin}`,
    data.company.address,
    [data.company.phone, data.company.email].filter(Boolean).join(' · '),
  ]) {
    if (row) doc.text(row, LEFT, doc.y, { width: headerWidth });
  }
  doc.y = Math.max(doc.y, logo ? top + 64 : doc.y) + 6;
  rule();
  gap();

  text(`Коммерческое предложение № ${data.number}`, { bold: true, size: 17, color: SLATE });
  text(
    [`от ${date(data.issuedOn)}`, data.revisionOf && `взамен № ${data.revisionOf}`]
      .filter(Boolean)
      .join(' · '),
    { color: MUTED },
  );
  gap();

  // Две колонки: кому и что.
  const half = WIDTH / 2 - 8;
  const columnTop = doc.y;
  const block = (x: number, title: string, rows: string[]) => {
    doc.font(BOLD).fontSize(8).fillColor(MUTED).text(title.toUpperCase(), x, columnTop, {
      width: half,
    });
    doc.font(REGULAR).fontSize(10).fillColor(INK);
    for (const row of rows.filter(Boolean)) doc.text(row, x, doc.y + 1, { width: half });
    return doc.y;
  };
  const { room } = data;
  const leftBottom = block(LEFT, 'Клиент', [
    data.customer.name,
    data.customer.phone ?? '',
    data.customer.email ?? '',
    `Проект: ${data.projectName}`,
  ]);
  const rightBottom = block(LEFT + WIDTH / 2 + 8, 'Помещение', [
    room.roomName,
    `Размеры: ${decimal(room.lengthM)} × ${decimal(room.widthM)} м, высота ${decimal(room.heightM)} м`,
    `Площадь пола: ${decimal(room.areaM2)} м²`,
    `Запас: ${decimal(room.wastePercent)} % · с запасом ${decimal(room.areaWithWasteM2)} м²`,
    room.coverageM2 ? `В упаковках: ${decimal(room.coverageM2)} м²` : '',
  ]);
  doc.y = Math.max(leftBottom, rightBottom);
  gap();

  const row = (cells: string[], header = false) => {
    doc.font(header ? BOLD : REGULAR).fontSize(9);
    const height = Math.max(
      ...COLUMNS.map((c, i) => doc.heightOfString(cells[i] ?? '', { width: c.width - 8 })),
    );
    ensure(height + 16);
    if (header) doc.rect(LEFT, doc.y - 4, WIDTH, height + 9).fill(SKY);
    const y = doc.y;
    let x = LEFT;
    doc.fillColor(header ? SLATE : INK);
    COLUMNS.forEach((column, i) => {
      doc.text(cells[i] ?? '', x + 4, y, { width: column.width - 8, align: column.align });
      x += column.width;
    });
    doc.y = y + height + 2;
    rule();
  };

  row(
    COLUMNS.map((c) => c.title),
    true,
  );
  for (const item of data.items) {
    row([
      item.sku ? `${item.name}\nАртикул: ${item.sku}` : item.name,
      decimal(item.quantity),
      item.unit === 'pack' ? 'уп.' : 'м²',
      money(item.priceMinor, data.currency),
      money(item.lineTotalMinor, data.currency),
    ]);
  }

  const amount = (label: string, value: string, strong = false) => {
    ensure(strong ? 30 : 16);
    const y = doc.y;
    if (strong) doc.rect(LEFT + WIDTH - 260, y - 5, 260, 26).fill(SLATE);
    doc
      .font(strong ? BOLD : REGULAR)
      .fontSize(strong ? 13 : 10)
      .fillColor(strong ? '#ffffff' : INK)
      .text(label, LEFT + WIDTH - 252, y, { width: 130 })
      .text(value, LEFT + WIDTH - 130, y, { width: 124, align: 'right' });
    doc.y = y + (strong ? 28 : 16);
  };

  gap();
  if (data.discountMinor > 0 || data.extras.length > 0) {
    amount('Материалы', money(data.subtotalMinor, data.currency));
    if (data.discountMinor > 0) {
      amount(
        `Скидка ${data.discountPercent.toLocaleString('ru-KZ')} %`,
        `−${money(data.discountMinor, data.currency)}`,
      );
    }
    for (const extra of data.extras) amount(extra.label, money(extra.amountMinor, data.currency));
    doc.y += 4;
  }
  amount('Итого', money(data.totalMinor, data.currency), true);
  gap();

  text('Без учёта НДС и подрезки.', { size: 9, color: MUTED });
  text(`Предложение действительно до ${date(data.validUntil)} включительно.`, {
    size: 9,
    color: MUTED,
  });
  if (data.terms) {
    gap();
    text('Условия', { bold: true });
    text(data.terms);
  }
  gap();
  text(`Менеджер: ${data.managerName}`);

  // Подвал на каждой странице; нижнее поле временно снимается, иначе появится пустая страница.
  const pages = doc.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    doc
      .font(REGULAR)
      .fontSize(8)
      .fillColor(MUTED)
      .text(
        `${data.number} · сформировано в ArchPlanner Sales · стр. ${i + 1} из ${pages.count}`,
        LEFT,
        doc.page.height - 32,
        { width: WIDTH, align: 'center', lineBreak: false },
      );
  }

  doc.end();
  return done;
};
