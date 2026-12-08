import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Пакет при загрузке вешает на beforeExit обработчик, завершающий процесс с кодом 0, — из-за этого
 * упавшие тесты выглядели успешными. Убираем его: БД мы останавливаем явно.
 */
const loadEmbeddedPostgres = async () => {
  // EventEmitter-тип: у process перегрузки не принимают объединение имён событий.
  const emitter: NodeJS.EventEmitter = process;
  const events = ['beforeExit', 'exit'];
  const before = new Set(events.flatMap((event) => emitter.listeners(event)));
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  for (const event of events) {
    for (const listener of emitter.listeners(event)) {
      if (!before.has(listener)) emitter.removeListener(event, listener as () => void);
    }
  }
  return EmbeddedPostgres;
};

/** PostgreSQL из npm-пакета для разработки и тестов: ничего не устанавливается в систему. */
export const startEmbeddedDb = async (options: {
  dir: string;
  port: number;
  password: string;
  database: string;
  persistent: boolean;
}) => {
  const EmbeddedPostgres = await loadEmbeddedPostgres();
  const postgres = new EmbeddedPostgres({
    databaseDir: options.dir,
    port: options.port,
    user: 'archplanner',
    password: options.password,
    persistent: options.persistent,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
  });
  const fresh = !existsSync(join(options.dir, 'PG_VERSION'));
  if (fresh) await postgres.initialise();
  await postgres.start();
  if (fresh) await postgres.createDatabase(options.database);
  return {
    url: `postgresql://archplanner:${options.password}@localhost:${options.port}/${options.database}`,
    stop: () => postgres.stop(),
  };
};
