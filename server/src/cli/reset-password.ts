import { resetPasswordByEmail } from '../modules/auth/password-change.js';
import { createDb } from '../shared/db.js';
import { loadEnv } from '../shared/env.js';

const email = process.argv[2];
if (!email) {
  console.error('Использование: reset-password <email>');
  process.exit(1);
}

const db = createDb(loadEnv().DATABASE_URL);
const temporary = await resetPasswordByEmail(db, email);
await db.$disconnect();

if (!temporary) {
  console.error('Пользователь не найден');
  process.exit(1);
}
console.log(`Временный пароль: ${temporary}`);
console.log('Передайте его пользователю лично. При входе система потребует сменить пароль.');
