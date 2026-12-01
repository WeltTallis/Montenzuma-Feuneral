import { Request, Response } from 'express';
import { resolveDatabase, safeTenantExecute, safeTenantQuery } from '../../../shared/dbConfig';

const TABLE = 'deceased_viewing_bookings';
const initializedDatabases = new Set<string>();

async function tenantDatabase(req: Request): Promise<string> {
  const current = (req as any).tenant?.db_name || (req as any).dbName;
  if (current) return current;
  const slug = (req as any).tenantSlug || req.headers['x-tenant-slug'];
  if (!slug || typeof slug !== 'string') throw new Error('Tenant database could not be resolved');
  const dbName = await resolveDatabase(slug);
  if (!dbName) throw new Error('Tenant database could not be resolved');
  return dbName;
}

async function ensureTable(dbName: string): Promise<void> {
  if (initializedDatabases.has(dbName)) return;
  await safeTenantExecute(dbName, `
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      deceased_id VARCHAR(100) NOT NULL,
      session_title VARCHAR(200) NOT NULL,
      audience VARCHAR(30) NOT NULL DEFAULT 'public',
      booking_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      location VARCHAR(200) NULL,
      chapel_name VARCHAR(200) NULL,
      officiant VARCHAR(200) NULL,
      expected_attendees INT UNSIGNED NULL,
      attendee_limit INT UNSIGNED NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
      notes TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_viewing_deceased_date (deceased_id, booking_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `, []);
  initializedDatabases.add(dbName);
}

const normalize = (body: any) => ({
  session_title: String(body.session_title || '').trim(),
  audience: body.audience === 'private' ? 'private' : 'public',
  booking_date: String(body.booking_date || '').slice(0, 10),
  start_time: String(body.start_time || '').slice(0, 8),
  end_time: String(body.end_time || '').slice(0, 8),
  location: String(body.location || '').trim() || null,
  chapel_name: String(body.chapel_name || '').trim() || null,
  officiant: String(body.officiant || '').trim() || null,
  expected_attendees: body.expected_attendees === '' || body.expected_attendees == null ? null : Number(body.expected_attendees),
  attendee_limit: body.attendee_limit === '' || body.attendee_limit == null ? null : Number(body.attendee_limit),
  status: ['scheduled', 'confirmed', 'pending', 'cancelled', 'completed'].includes(body.status) ? body.status : 'scheduled',
  notes: String(body.notes || '').trim() || null,
});

function validate(input: ReturnType<typeof normalize>): string | null {
  if (!input.session_title) return 'Viewing session title is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.booking_date)) return 'A valid viewing date is required.';
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(input.start_time) || !/^\d{2}:\d{2}(:\d{2})?$/.test(input.end_time)) return 'Valid start and end times are required.';
  if (input.end_time <= input.start_time) return 'End time must be later than start time.';
  if ([input.expected_attendees, input.attendee_limit].some((n) => n !== null && (!Number.isInteger(n) || n < 0))) return 'Attendee counts must be whole numbers greater than or equal to zero.';
  return null;
}

export async function listViewingBookings(req: Request, res: Response) {
  try {
    const dbName = await tenantDatabase(req);
    await ensureTable(dbName);
    const rows = await safeTenantQuery(dbName,
      `SELECT * FROM ${TABLE} WHERE deceased_id = ? ORDER BY booking_date ASC, start_time ASC, id DESC`,
      [req.params.id]
    );
    return res.json({ success: true, data: rows || [] });
  } catch (error: any) {
    console.error('[viewing bookings] list failed:', error?.message || error);
    return res.status(500).json({ success: false, message: error?.message || 'Could not load viewing bookings.' });
  }
}

export async function createViewingBooking(req: Request, res: Response) {
  try {
    const input = normalize(req.body);
    const validationError = validate(input);
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    const dbName = await tenantDatabase(req);
    await ensureTable(dbName);
    const result: any = await safeTenantExecute(dbName, `
      INSERT INTO ${TABLE} (deceased_id, session_title, audience, booking_date, start_time, end_time,
        location, chapel_name, officiant, expected_attendees, attendee_limit, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [req.params.id, input.session_title, input.audience, input.booking_date, input.start_time, input.end_time,
      input.location, input.chapel_name, input.officiant, input.expected_attendees, input.attendee_limit, input.status, input.notes]);
    const id = result?.insertId || result?.[0]?.insertId;
    const rows = id ? await safeTenantQuery(dbName, `SELECT * FROM ${TABLE} WHERE id = ?`, [id]) : [];
    return res.status(201).json({ success: true, data: rows?.[0] || { ...input, deceased_id: req.params.id, id } });
  } catch (error: any) {
    console.error('[viewing bookings] create failed:', error?.message || error);
    return res.status(500).json({ success: false, message: error?.message || 'Could not save the viewing booking.' });
  }
}

export async function updateViewingBooking(req: Request, res: Response) {
  try {
    const dbName = await tenantDatabase(req);
    await ensureTable(dbName);
    const existing = await safeTenantQuery(dbName,
      `SELECT id FROM ${TABLE} WHERE id = ? AND deceased_id = ? LIMIT 1`,
      [req.params.bookingId, req.params.id]
    ) as any[];
    if (!existing?.length) return res.status(404).json({ success: false, message: 'Viewing booking not found for this deceased.' });

    if (req.body.status === 'cancelled') {
      await safeTenantExecute(dbName, `UPDATE ${TABLE} SET status = 'cancelled' WHERE id = ? AND deceased_id = ?`, [req.params.bookingId, req.params.id]);
    } else {
      const input = normalize(req.body);
      const validationError = validate(input);
      if (validationError) return res.status(400).json({ success: false, message: validationError });
      await safeTenantExecute(dbName, `UPDATE ${TABLE} SET session_title = ?, audience = ?, booking_date = ?, start_time = ?, end_time = ?,
        location = ?, chapel_name = ?, officiant = ?, expected_attendees = ?, attendee_limit = ?, status = ?, notes = ?
        WHERE id = ? AND deceased_id = ?`, [input.session_title, input.audience, input.booking_date, input.start_time, input.end_time,
        input.location, input.chapel_name, input.officiant, input.expected_attendees, input.attendee_limit, input.status, input.notes,
        req.params.bookingId, req.params.id]);
    }
    const rows = await safeTenantQuery(dbName, `SELECT * FROM ${TABLE} WHERE id = ? AND deceased_id = ?`, [req.params.bookingId, req.params.id]);
    return res.json({ success: true, data: rows?.[0] || null });
  } catch (error: any) {
    console.error('[viewing bookings] update failed:', error?.message || error);
    return res.status(500).json({ success: false, message: error?.message || 'Could not update the viewing booking.' });
  }
}
