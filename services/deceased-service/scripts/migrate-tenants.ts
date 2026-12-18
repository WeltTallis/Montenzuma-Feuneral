import 'dotenv/config';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { runDeceasedMigrations } from '../services/migrationRunner';

const registryDatabase = process.env.MASTER_DB_NAME || 'tenant_tracking';

interface TenantDatabaseRow extends RowDataPacket {
  db_name: string;
}

async function getActiveTenantDatabases(): Promise<string[]> {
  const registry = mysql.createPool({
    host: process.env.TENANT_TRACKING_DB_HOST || process.env.DB_HOST || '127.0.0.1',
    port: Number.parseInt(process.env.TENANT_TRACKING_DB_PORT || process.env.DB_PORT || '3306', 10),
    user: process.env.TENANT_TRACKING_DB_USER || process.env.DB_USER || 'restpoint_user',
    password: process.env.TENANT_TRACKING_DB_PASSWORD || process.env.DB_PASSWORD || '',
    database: registryDatabase,
    waitForConnections: true,
    connectionLimit: 2,
  });

  try {
    const [tenantRows] = await registry.query<TenantDatabaseRow[]>(
      'SELECT db_name FROM tenants WHERE status = ? AND db_name IS NOT NULL',
      ['active']
    );
    const [branchRows] = await registry.query<TenantDatabaseRow[]>(
      'SELECT branch_db_name AS db_name FROM branches WHERE is_active = TRUE AND branch_db_name IS NOT NULL'
    );
    return [...new Set(
      [...tenantRows, ...branchRows]
        .map(({ db_name }) => String(db_name || '').trim())
        .filter(Boolean)
    )];
  } finally {
    await registry.end();
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const databaseIndex = args.indexOf('--database');
  if (
    (databaseIndex === -1 && args.some((arg) => arg !== '--all')) ||
    (databaseIndex !== -1 && (databaseIndex !== 0 || args.length !== 2))
  ) {
    throw new Error('Usage: npm run migrate [-- --all] | npm run migrate:database -- <active-db-name>');
  }
  const selectedDatabase = databaseIndex >= 0 ? args[databaseIndex + 1] : undefined;
  if (databaseIndex >= 0 && !selectedDatabase) {
    throw new Error('Provide a database name after --database.');
  }

  const databases = await getActiveTenantDatabases();
  if (selectedDatabase && !databases.includes(selectedDatabase)) {
    throw new Error(`Database "${selectedDatabase}" is not an active tenant or branch database.`);
  }

  const targets = selectedDatabase ? [selectedDatabase] : databases;
  if (!targets.length) {
    console.info('[DECEASED] No active tenant databases found for migration.');
    return;
  }

  for (const database of targets) {
    console.info(`[DECEASED] Migrating ${database}`);
    await runDeceasedMigrations(database);
  }
  console.info(`[DECEASED] Migration run complete for ${targets.length} database(s).`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[DECEASED] Migration command failed: ${message}`);
  process.exitCode = 1;
});
