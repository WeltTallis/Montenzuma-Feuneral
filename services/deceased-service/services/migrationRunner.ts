import knex, { type Knex } from 'knex';
import path from 'path';

const migrationRuns = new Map<string, Promise<void>>();

const createTenantKnex = (database: string): Knex => knex({
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number.parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'restpoint_user',
    password: process.env.DB_PASSWORD || '',
    database,
    charset: 'utf8mb4',
  },
  pool: { min: 0, max: 2 },
  migrations: {
    directory: path.resolve(__dirname, '../migrations/knex'),
    tableName: 'knex_migrations_deceased',
    loadExtensions: ['.js'],
  },
});

export async function runDeceasedMigrations(database: string): Promise<void> {
  const existingRun = migrationRuns.get(database);
  if (existingRun) return existingRun;

  const migrationRun = (async () => {
    const databaseKnex = createTenantKnex(database);
    try {
      const [, appliedMigrations] = await databaseKnex.migrate.latest();
      if (appliedMigrations.length > 0) {
        console.info(`[DECEASED] Applied ${appliedMigrations.length} migration(s) to ${database}`);
      }
    } finally {
      await databaseKnex.destroy();
    }
  })();

  migrationRuns.set(database, migrationRun);
  try {
    await migrationRun;
  } catch (error) {
    if (migrationRuns.get(database) === migrationRun) migrationRuns.delete(database);
    throw error;
  }
}
