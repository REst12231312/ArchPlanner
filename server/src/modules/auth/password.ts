import { hash, verify } from '@node-rs/argon2';

// Argon2id (алгоритм библиотеки по умолчанию), параметры из рекомендаций OWASP.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string) => hash(password, OPTIONS);

export const verifyPassword = (passwordHash: string, password: string) =>
  verify(passwordHash, password);

/** Для несуществующего email проверяем пустышку, чтобы время ответа не выдавало аккаунты. */
export const dummyHash = hashPassword('dummy-password-for-timing');
