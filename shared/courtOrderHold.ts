import { safeTenantExecute } from './dbConfig';

const initializedDatabases = new Set<string>();

export const ensureCourtOrderHoldTable = async (dbName: string): Promise<void> => {
  if (initializedDatabases.has(dbName)) return;

  await safeTenantExecute(dbName, `
    CREATE TABLE IF NOT EXISTS deceased_court_order_holds (
      deceased_id VARCHAR(100) NOT NULL,
      admission_number VARCHAR(100) NOT NULL,
      tenant_slug VARCHAR(255) NULL,
      court_order_reference VARCHAR(255) NULL,
      court_order_document_id BIGINT NULL,
      court_order_document_name VARCHAR(255) NULL,
      notes TEXT NULL,
      is_on_hold TINYINT(1) NOT NULL DEFAULT 1,
      placed_by VARCHAR(255) NULL,
      placed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      lifted_by VARCHAR(255) NULL,
      lifted_at DATETIME NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (deceased_id),
      INDEX idx_court_order_hold_admission (admission_number),
      INDEX idx_court_order_hold_status (is_on_hold)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await safeTenantExecute(dbName, `
    CREATE TABLE IF NOT EXISTS deceased_court_order_hold_events (
      event_id BIGINT NOT NULL AUTO_INCREMENT,
      deceased_id VARCHAR(100) NOT NULL,
      admission_number VARCHAR(100) NOT NULL,
      event_type VARCHAR(20) NOT NULL,
      court_order_reference VARCHAR(255) NULL,
      court_order_document_id BIGINT NULL,
      court_order_document_name VARCHAR(255) NULL,
      notes TEXT NULL,
      acted_by VARCHAR(255) NULL,
      occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (event_id),
      INDEX idx_court_hold_events_deceased (deceased_id, occurred_at),
      INDEX idx_court_hold_events_admission (admission_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  initializedDatabases.add(dbName);
};
