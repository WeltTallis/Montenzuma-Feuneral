import { ensureCourtOrderHoldTable } from '../../../shared/courtOrderHold';
import { getTenantDB, resolveDatabase } from '../../../shared/dbConfig';
import redisService from '../../../packages/shared-services/dist/redisService';
import { runDeceasedMigrations } from '../services/migrationRunner';
import { tableColumns } from '../utils/tenantSchema';
import { Request, Response } from 'express';

const normalizedHold = (row: any) => ({
  isOnHold: Boolean(Number(row?.is_on_hold)),
  courtOrderReference: row?.court_order_reference || '',
  courtOrderDocumentId: row?.court_order_document_id || null,
  courtOrderDocumentName: row?.court_order_document_name || '',
  notes: row?.notes || '',
  placedBy: row?.placed_by || '',
  placedAt: row?.placed_at || null,
  liftedBy: row?.lifted_by || '',
  liftedAt: row?.lifted_at || null,
  history: Array.isArray(row?.history) ? row.history.map((event: any) => ({
    eventType: event.event_type,
    courtOrderReference: event.court_order_reference || '',
    courtOrderDocumentId: event.court_order_document_id || null,
    courtOrderDocumentName: event.court_order_document_name || '',
    notes: event.notes || '',
    actedBy: event.acted_by || '',
    occurredAt: event.occurred_at || null,
  })) : [],
});

const requestContext = async (req: Request) => {
  const tenantSlug = (req as any).tenantSlug || (req as any).tenant?.slug
    || req.headers['x-tenant-slug'] as string || req.headers['x-slug'] as string;
  const dbName = (req as any).tenant?.db_name || (tenantSlug ? await resolveDatabase(tenantSlug) : null);
  return { tenantSlug, dbName };
};

const findDeceased = async (dbName: string, id: string, connection?: any) => {
  const columns = await tableColumns(dbName, 'deceased');
  if (!columns.has('deceased_id') || !columns.has('admission_number')) return null;

  const notDeleted = columns.has('is_deleted') ? ' AND (is_deleted = FALSE OR is_deleted IS NULL)' : '';
  const statusFields = ['body_status', 'admission_status']
    .filter((column) => columns.has(column));
  const statusProjection = statusFields.length ? `, ${statusFields.join(', ')}` : '';
  const executor = connection || await getTenantDB(dbName);
  const selectors: Array<[string, string | number]> = [];
  if (columns.has('id') && /^\d+$/.test(id)) selectors.push(['id = ?', Number(id)]);
  selectors.push(['deceased_id = ?', id], ['admission_number = ?', id]);

  for (const [selector, value] of selectors) {
    const query = `SELECT deceased_id, admission_number${statusProjection} FROM deceased WHERE ${selector}${notDeleted} LIMIT 1${connection ? ' FOR UPDATE' : ''}`;
    const [rows] = await executor.execute(query, [value]);
    if (Array.isArray(rows) && rows.length) return rows[0];
  }
  return null;
};

const getHoldRecord = async (dbName: string, deceasedId: string) => {
  const pool = await getTenantDB(dbName);
  const [rows] = await pool.execute(
    'SELECT * FROM deceased_court_order_holds WHERE deceased_id = ? LIMIT 1',
    [deceasedId]
  );
  const [history] = await pool.execute(
    'SELECT * FROM deceased_court_order_hold_events WHERE deceased_id = ? ORDER BY occurred_at DESC, event_id DESC',
    [deceasedId]
  );
  return { ...(rows as any[])[0], history };
};

export const getCourtOrderHold = async (req: Request, res: Response): Promise<Response> => {
  const id = String(req.params.id || '').trim();
  if (!id) return res.status(400).json({ success: false, message: 'Deceased ID is required' });

  try {
    const { dbName } = await requestContext(req);
    if (!dbName) return res.status(400).json({ success: false, message: 'Tenant database could not be resolved' });
    await runDeceasedMigrations(dbName);
    await ensureCourtOrderHoldTable(dbName);

    const deceased = await findDeceased(dbName, id);
    if (!deceased) return res.status(404).json({ success: false, message: 'Deceased record not found' });

    const hold = await getHoldRecord(dbName, deceased.deceased_id);
    return res.status(200).json({ success: true, data: normalizedHold(hold) });
  } catch (error: any) {
    console.error('Error fetching court-order hold:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch court-order hold status' });
  }
};

export const setCourtOrderHold = async (req: Request, res: Response): Promise<Response> => {
  const id = String(req.params.id || '').trim();
  const { isOnHold, courtOrderReference, courtOrderDocumentId, courtOrderDocumentName, notes, replaceDocument } = req.body || {};
  if (!id) return res.status(400).json({ success: false, message: 'Deceased ID is required' });
  if (typeof isOnHold !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isOnHold must be true or false' });
  }
  if (replaceDocument != null && typeof replaceDocument !== 'boolean') {
    return res.status(400).json({ success: false, message: 'replaceDocument must be true or false' });
  }
  if (replaceDocument && !isOnHold) {
    return res.status(400).json({ success: false, message: 'A replacement document requires an active court-order hold' });
  }
  if (courtOrderReference != null && typeof courtOrderReference !== 'string') {
    return res.status(400).json({ success: false, message: 'Court order reference must be text' });
  }
  if (notes != null && typeof notes !== 'string') {
    return res.status(400).json({ success: false, message: 'Hold notes must be text' });
  }
  const documentId = Number(courtOrderDocumentId);
  if (isOnHold && (!Number.isSafeInteger(documentId) || documentId <= 0)) {
    return res.status(400).json({ success: false, message: 'Attach a court-order document before placing a hold' });
  }
  if (courtOrderDocumentName != null && typeof courtOrderDocumentName !== 'string') {
    return res.status(400).json({ success: false, message: 'Court-order document name must be text' });
  }

  const reference = String(courtOrderReference || '').trim();
  const documentName = String(courtOrderDocumentName || '').trim();
  const holdNotes = String(notes || '').trim();
  if (reference.length > 255) {
    return res.status(400).json({ success: false, message: 'Court order reference must be 255 characters or fewer' });
  }
  if (holdNotes.length > 5000) {
    return res.status(400).json({ success: false, message: 'Hold notes must be 5000 characters or fewer' });
  }
  if (documentName.length > 255) {
    return res.status(400).json({ success: false, message: 'Court-order document name must be 255 characters or fewer' });
  }
  if (isOnHold && !documentName) {
    return res.status(400).json({ success: false, message: 'Court-order document name is required' });
  }

  let connection: any = null;
  try {
    const { tenantSlug, dbName } = await requestContext(req);
    if (!dbName) return res.status(400).json({ success: false, message: 'Tenant database could not be resolved' });
    await runDeceasedMigrations(dbName);
    await ensureCourtOrderHoldTable(dbName);

    const db = await getTenantDB(dbName);
    connection = await db.getConnection();
    await connection.beginTransaction();

    const deceased = await findDeceased(dbName, id, connection);
    if (!deceased) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Deceased record not found' });
    }

    if (isOnHold && replaceDocument) {
      const user = (req as any).user || {};
      const actor = String(user.full_name || user.fullName || user.name || user.username || user.email || user.userId || user.id || 'unknown').slice(0, 255);
      const [currentRows] = await connection.execute(
        'SELECT court_order_reference, notes FROM deceased_court_order_holds WHERE deceased_id = ? AND is_on_hold = 1 LIMIT 1 FOR UPDATE',
        [deceased.deceased_id]
      );
      const current = (currentRows as any[])[0];
      if (!current) {
        await connection.rollback();
        return res.status(409).json({ success: false, message: 'There is no active court-order hold to update' });
      }

      await connection.execute(`
        UPDATE deceased_court_order_holds
        SET court_order_document_id = ?, court_order_document_name = ?
        WHERE deceased_id = ? AND is_on_hold = 1
      `, [documentId, documentName || null, deceased.deceased_id]);
      await connection.execute(`
        INSERT INTO deceased_court_order_hold_events (
          deceased_id, admission_number, event_type, court_order_reference,
          court_order_document_id, court_order_document_name, notes, acted_by, occurred_at
        ) VALUES (?, ?, 'document_updated', ?, ?, ?, ?, ?, NOW())
      `, [
        deceased.deceased_id,
        deceased.admission_number,
        current.court_order_reference || null,
        documentId,
        documentName || null,
        current.notes || null,
        actor,
      ]);
    } else if (isOnHold) {
      const bodyStatus = String(deceased.body_status || '').toLowerCase();
      const admissionStatus = String(deceased.admission_status || '').toLowerCase();
      if (['released', 'transferred', 'buried'].includes(bodyStatus) ||
        ['released', 'buried'].includes(admissionStatus)) {
        await connection.rollback();
        return res.status(409).json({ success: false, message: 'A hold cannot be placed on a deceased record that has already been released' });
      }

      const user = (req as any).user || {};
      const actor = String(user.full_name || user.fullName || user.name || user.username || user.email || user.userId || user.id || 'unknown').slice(0, 255);
      await connection.execute(`
        INSERT INTO deceased_court_order_holds (
          deceased_id, admission_number, tenant_slug, court_order_reference,
          court_order_document_id, court_order_document_name, notes,
          is_on_hold, placed_by, placed_at, lifted_by, lifted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, NOW(), NULL, NULL)
        ON DUPLICATE KEY UPDATE
          admission_number = VALUES(admission_number),
          tenant_slug = VALUES(tenant_slug),
          court_order_reference = VALUES(court_order_reference),
          court_order_document_id = VALUES(court_order_document_id),
          court_order_document_name = VALUES(court_order_document_name),
          notes = VALUES(notes),
          is_on_hold = 1,
          placed_by = VALUES(placed_by),
          placed_at = NOW(),
          lifted_by = NULL,
          lifted_at = NULL
      `, [
        deceased.deceased_id,
        deceased.admission_number,
        tenantSlug || null,
        reference || null,
        documentId,
        documentName || null,
        holdNotes || null,
        actor,
      ]);
      await connection.execute(`
        INSERT INTO deceased_court_order_hold_events (
          deceased_id, admission_number, event_type, court_order_reference,
          court_order_document_id, court_order_document_name, notes, acted_by, occurred_at
        ) VALUES (?, ?, 'placed', ?, ?, ?, ?, ?, NOW())
      `, [deceased.deceased_id, deceased.admission_number, reference || null, documentId, documentName || null, holdNotes || null, actor]);
    } else {
      const user = (req as any).user || {};
      const actor = String(user.full_name || user.fullName || user.name || user.username || user.email || user.userId || user.id || 'unknown').slice(0, 255);
      const [liftResult] = await connection.execute(`
        UPDATE deceased_court_order_holds
        SET is_on_hold = 0, lifted_by = ?, lifted_at = NOW()
        WHERE deceased_id = ? AND is_on_hold = 1
      `, [actor, deceased.deceased_id]);
      if (Number((liftResult as any).affectedRows) > 0) {
        const [currentRows] = await connection.execute(
          'SELECT court_order_reference, court_order_document_id, court_order_document_name, notes FROM deceased_court_order_holds WHERE deceased_id = ? LIMIT 1',
          [deceased.deceased_id]
        );
        const current = (currentRows as any[])[0] || {};
        await connection.execute(`
          INSERT INTO deceased_court_order_hold_events (
            deceased_id, admission_number, event_type, court_order_reference,
            court_order_document_id, court_order_document_name, notes, acted_by, occurred_at
          ) VALUES (?, ?, 'lifted', ?, ?, ?, ?, ?, NOW())
        `, [
          deceased.deceased_id,
          deceased.admission_number,
          current.court_order_reference || null,
          current.court_order_document_id || null,
          current.court_order_document_name || null,
          current.notes || null,
          actor,
        ]);
      }
    }

    const [rows] = await connection.execute(
      'SELECT * FROM deceased_court_order_holds WHERE deceased_id = ? LIMIT 1',
      [deceased.deceased_id]
    );
    const [history] = await connection.execute(
      'SELECT * FROM deceased_court_order_hold_events WHERE deceased_id = ? ORDER BY occurred_at DESC, event_id DESC',
      [deceased.deceased_id]
    );
    await connection.commit();
    try {
      await redisService.clearServiceCache('deceased-service', tenantSlug);
    } catch (cacheError: any) {
      console.warn('Failed to invalidate deceased list cache after court-order hold update:', cacheError?.message || cacheError);
    }
    return res.status(200).json({
      success: true,
      message: replaceDocument ? 'Court-order document replaced' : isOnHold ? 'Court-order hold placed' : 'Court-order hold lifted',
      data: normalizedHold({ ...(rows as any[])[0], history }),
    });
  } catch (error: any) {
    if (connection) await connection.rollback().catch(() => undefined);
    console.error('Error updating court-order hold:', error);
    return res.status(500).json({ success: false, message: 'Failed to update court-order hold' });
  } finally {
    connection?.release();
  }
};
