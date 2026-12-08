import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
// DejaVu содержит кириллицу, казахские буквы и знак тенге.
const REGULAR = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const BOLD = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');

export interface QuoteDocument {
  number: string;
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

const COLUMNS = [
  { title: 'Товар', width: 215, align: 'left' },
  { title: 'Кол-во', width: 75, align: 'right' },
  { title: 'Ед.', width: 35, align: 'left' },
  { title: 'Цена', width: 90, align: 'right' },
  { title: 'Сумма', width: 100, align: 'right' },
] as const;

const LEFT = 40;
const WIDTH = 515;

export const renderQuote = (data: QuoteDocument, logo: Buffer | null): Promise<Buffer> => {
  const doc = new PDFDocument({
    size: 'A4',
    margin: LEFT,
    font: REGULAR,
    info: { Title: `Коммерческое предложение ${data.number}`, Author: data.company.name },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const text = (value: string, options: { bold?: boolean; size?: number } = {}) => {
    doc
      .font(options.bold ? BOLD : REGULAR)
      .fontSize(options.size ?? 10)
      .text(value, LEFT, doc.y, { width: WIDTH });
  };
  const gap = () => doc.moveDown(0.8);
  const line = () => {
    doc
      .moveTo(LEFT, doc.y + 2)
      .lineTo(LEFT + WIDTH, doc.y + 2)
      .lineWidth(0.5)
      .stroke('#999999');
    doc.y += 8;
  };

  // Шапка: логотип справа, реквизиты слева.
  const top = doc.y;
  if (logo) {
    doc.image(logo, LEFT + WIDTH - 140, top, { fit: [140, 60], align: 'right' });
  }
  const headerWidth = logo ? WIDTH - 160 : WIDTH;
  doc.font(BOLD).fontSize(14).text(data.company.name, LEFT, top, { width: headerWidth });
  doc.font(REGULAR).fontSize(9);
  for (const row of [
    data.company.bin && `БИН/ИИН: ${data.company.bin}`,
    data.company.address,
    [data.company.phone, data.company.email].filter(Boolean).join(' · '),
  ]) {
    if (row) doc.text(row, LEFT, doc.y, { width: headerWidth });
  }
  doc.y = Math.max(doc.y, logo ? top + 64 : doc.y);
  line();

  text(`Коммерческое предложение № ${data.number} от ${date(data.issuedOn)}`, {
    bold: true,
    size: 14,
  });
  gap();
  text(`Клиент: ${data.customer.name}`);
  const contacts = [data.customer.phone, data.customer.email].filter(Boolean).join(' · ');
  if (contacts) text(contacts);
  text(`Проект: ${data.projectName}`);
  gap();

  const { room } = data;
  text(`Помещение: ${room.roomName}`, { bold: true });
  text(
    `Размеры: ${decimal(room.lengthM)} × ${decimal(room.widthM)} м, высота ${decimal(room.heightM)} м`,
  );
  text(`Площадь пола: ${decimal(room.areaM2)} м²`);
  text(
    `Запас: ${decimal(room.wastePercent)} % · площадь с запасом: ${decimal(room.areaWithWasteM2)} м²`,
  );
  if (room.coverageM2) text(`Фактическое покрытие в упаковках: ${decimal(room.coverageM2)} м²`);
  gap();

  const row = (cells: string[], bold = false) => {
    doc.font(bold ? BOLD : REGULAR).fontSize(9);
    const height = Math.max(
      ...COLUMNS.map((c, i) => doc.heightOfString(cells[i] ?? '', { width: c.width - 6 })),
    );
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const y = doc.y;
    let x = LEFT;
    COLUMNS.forEach((column, i) => {
      doc.text(cells[i] ?? '', x, y, { width: column.width - 6, align: column.align });
      x += column.width;
    });
    doc.y = y + height + 2;
    line();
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

  doc
    .font(BOLD)
    .fontSize(13)
    .text(`Итого: ${money(data.totalMinor, data.currency)}`, LEFT, doc.y, {
      width: WIDTH,
      align: 'right',
    });
  gap();
  text('Без учёта НДС, доставки, монтажа и подрезки.', { size: 9 });
  text(`Предложение действительно до ${date(data.validUntil)} включительно.`, { size: 9 });
  if (data.terms) {
    gap();
    text('Условия', { bold: true });
    text(data.terms);
  }
  gap();
  text(`Менеджер: ${data.managerName}`);

  doc.end();
  return done;
};
