import { existsSync } from 'node:fs';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

/** PostgreSQL из npm-пакета для разработки и тестов: ничего не устанавливается в систему. */
export const startEmbeddedDb = async (options: {
  dir: string;
  port: number;
  password: string;
  database: string;
  persistent: boolean;
}) => {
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
