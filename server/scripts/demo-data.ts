import sharp from 'sharp';
import { register } from '../src/modules/auth/auth.service.js';
import type { AuthContext } from '../src/modules/auth/session.js';
import { companyService } from '../src/modules/company/company.service.js';
import { customersService } from '../src/modules/customers/customers.service.js';
import { filesService } from '../src/modules/files/files.service.js';
import type { Storage } from '../src/modules/files/storage.js';
import { createProductSchema } from '../src/modules/products/products.schema.js';
import { productsService } from '../src/modules/products/products.service.js';
import { projectsService } from '../src/modules/projects/projects.service.js';
import type { Db } from '../src/shared/db.js';

/** Только для локального показа. Все названия, цены и реквизиты вымышленные. */
export const DEMO_EMAIL = 'demo@example.test';
export const DEMO_PASSWORD = 'demo-password-local';

type Row = [
  name: string,
  category: 'laminate' | 'vinyl' | 'parquet' | 'linoleum',
  tenge: number,
  saleUnit: 'pack' | 'm2',
  packAreaM2: number | null,
  waste: number,
  color: string,
];

const PRODUCTS: Row[] = [
  ['Демо Дуб натуральный', 'laminate', 13200, 'pack', 2.4, 10, '#b8895a'],
  ['Демо Дуб беленый', 'laminate', 12600, 'pack', 2.397, 10, '#d6c3a5'],
  ['Демо Дуб дымчатый', 'laminate', 14100, 'pack', 2.131, 10, '#8f7a66'],
  ['Демо Орех тёмный', 'laminate', 15400, 'pack', 1.996, 10, '#6e4630'],
  ['Демо Ясень светлый', 'laminate', 11800, 'pack', 2.4, 7, '#cbb89a'],
  ['Демо Венге', 'laminate', 16200, 'pack', 1.996, 10, '#4a3226'],
  ['Демо Сосна', 'laminate', 9800, 'pack', 2.663, 7, '#cfa066'],
  ['Демо Винил серый камень', 'vinyl', 18900, 'pack', 2.23, 5, '#9a9a96'],
  ['Демо Винил дуб речной', 'vinyl', 17500, 'pack', 2.23, 5, '#a98d6d'],
  ['Демо Паркет дуб', 'parquet', 24500, 'm2', null, 12, '#a2743f'],
  ['Демо Паркет клён', 'parquet', 22800, 'm2', null, 12, '#c9a271'],
  ['Демо Линолеум бытовой', 'linoleum', 3900, 'm2', null, 5, '#b3a58f'],
];

/** Простая «доска» из пяти планок: заменяется настоящей текстурой товара. */
const texture = (color: string) => {
  const planks = Array.from({ length: 5 }, (_, i) => {
    const y = i * 96;
    const joint = 90 + ((i * 197) % 460);
    return `<rect y="${y}" width="640" height="96" fill="${color}" />
      <rect y="${y}" width="640" height="96" fill="${i % 2 ? '#000' : '#fff'}" opacity="0.07" />
      <rect y="${y}" width="640" height="2" fill="#000" opacity="0.35" />
      <rect x="${joint}" y="${y}" width="2" height="96" fill="#000" opacity="0.35" />`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">${planks}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};

/** Создаёт демо-компанию. Возвращает false, если она уже есть. */
export const seedDemo = async (db: Db, storage: Storage, email = DEMO_EMAIL) => {
  if (await db.user.findUnique({ where: { email } })) return false;

  const memberId = await register(db, {
    companyName: 'Демо-магазин покрытий',
    fullName: 'Демо Менеджер',
    email,
    password: DEMO_PASSWORD,
  });
  const member = await db.companyMember.findUniqueOrThrow({
    where: { id: memberId },
    include: { user: true, company: true },
  });
  const auth: AuthContext = {
    sessionId: '',
    csrfToken: '',
    memberId,
    userId: member.userId,
    companyId: member.companyId,
    role: 'owner',
    mustChangePassword: false,
    user: { id: member.userId, email, fullName: member.user.fullName },
    company: {
      id: member.companyId,
      name: member.company.name,
      currency: member.company.currency,
    },
  };

  await companyService(db, auth).update({
    bin: '000000000000',
    address: 'Демонстрационный адрес',
    phone: '+7 700 000 00 00',
  });

  const products = productsService(db, auth);
  const files = filesService(db, storage, auth);
  let firstProductId = '';
  for (const [index, row] of PRODUCTS.entries()) {
    const [name, category, tenge, saleUnit, packAreaM2, waste, color] = row;
    const file = await files.upload(await texture(color), 'texture');
    const product = await products.create(
      createProductSchema.parse({
        name,
        category,
        sku: `DEMO-${String(index + 1).padStart(3, '0')}`,
        priceMinor: tenge * 100,
        saleUnit,
        packAreaM2,
        defaultWastePercent: waste,
        textureFileId: file.id,
        textureWidthM: 1.28,
        textureHeightM: 0.96,
        brand: ['Demo Floor', 'Demo Wood', 'Demo Home'][index % 3],
        thicknessMm:
          category === 'parquet' ? 14 : category === 'laminate' ? 8 + (index % 2) * 2 : 4,
        wearClass: category === 'parquet' ? null : String(31 + (index % 4)),
        availability: index % 5 === 4 ? 'on_order' : 'in_stock',
      }),
    );
    firstProductId ||= product.id;
  }

  const customers = customersService(db, auth);
  const customer = await customers.create({
    name: 'Демо Клиент',
    phone: '+7 700 111 11 11',
    email: null,
    notes: 'Вымышленный клиент для показа',
  });

  const projects = projectsService(db, auth);
  const project = await projects.create({ customerId: customer.id, name: 'Гостиная (демо)' });
  const room = await projects.createRoom(project.id, {
    name: 'Гостиная',
    lengthM: 5,
    widthM: 4,
    heightM: 2.7,
  });
  await projects.saveDesign(room.id, {
    version: room.version,
    designJson: {
      ...room.designJson,
      floor: { productId: firstProductId, textureScale: [1, 1], rotationDeg: 0 },
    },
  });
  return true;
};
