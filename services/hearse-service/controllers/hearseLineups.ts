
import axios from 'axios';
import { extractRowDates, isValidDateKey } from '../utilities/hearseAvailability';
import { emitHearseDataChanged } from '../utilities/hearseRealtime';
import { getHearseConnection, getHearsePool } from '../database';
import { invalidateHearseCache } from '../utilities/hearseCache';
import { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { PoolConnection } from 'mysql2/promise';


class LineupError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

type TenantScope = { key: string; value: string; fallbackValue: string };

function getTenantScope(req: Request): TenantScope | null {
    const headerOf = (name: string): string | null => {
        const value = req.headers[name];
        return Array.isArray(value) ? value[0] : value ? String(value) : null;
    };
    const tenantId = (req as any).tenantId || (req as any).user?.tenantId || (req as any).user?.tenant_id
        || headerOf('x-tenant-id') || (req as any).tenant?.id || (req as any).tenant?.tenant_id;
    const tenantSlug = (req as any).tenantSlug || (req as any).user?.tenantSlug || (req as any).user?.tenant_slug
        || headerOf('x-tenant-slug') || (req as any).tenant?.tenant_slug;
    if (tenantId && String(tenantId).trim()) {
        const value = String(tenantId).trim();
        return { key: `id:${value}`, value, fallbackValue: String(tenantSlug || value).trim() };
    }
    if (tenantSlug && String(tenantSlug).trim()) {
        const value = String(tenantSlug).trim();
        return { key: `slug:${value}`, value, fallbackValue: value };
    }
    return null;
}

async function getBookingTenantFilter(connection: any, tenantScope: TenantScope) {
    if (tenantScope.key.startsWith('id:')) {
        const [columns]: any = await connection.query("SHOW COLUMNS FROM hearse_bookings LIKE 'tenant_id'");
        if (columns.length) {
            return {
                clause: '(hb.tenant_id = ? OR (hb.tenant_id IS NULL AND hb.tenant_db_name = ?))',
                params: [tenantScope.value, tenantScope.fallbackValue],
            };
        }
    }
    return {
        clause: 'hb.tenant_db_name = ?',
        params: [tenantScope.fallbackValue],
    };
}

function requireTenant(req: Request, res: Response) {
    const scope = getTenantScope(req);
    if (!scope || scope.key.length > 191) {
        res.status(400).json({ success: false, message: 'A valid tenant context is required for driver lineups.' });
        return null;
    }
    return scope;
}

function sendError(res: Response, error: unknown, fallback: string): void {
    if (error instanceof LineupError) {
        res.status(error.status).json({ success: false, message: error.message });
        return;
    }
    console.error(`[hearse-lineup] ${fallback}`, error);
    res.status(500).json({ success: false, message: fallback });
}

function dateParam(value: unknown): string | null {
    const date = String(value ?? '');
    return isValidDateKey(date) ? date : null;
}

const ACTIVE_BOOKING_STATUSES = ['pending', 'booked', 'confirmed', 'in_transit', 'transit', 'reserved', 'in_progress', 'pencil_hold', 'on_hold'];

async function lockDriver(connection: PoolConnection, driverId: number): Promise<void> {
    const [rows]: any = await connection.query('SELECT id FROM drivers WHERE id = ? FOR UPDATE', [driverId]);
    if (!rows.length) throw new LineupError(404, 'Selected driver was not found.');
}

async function getTenantBookings(connection: PoolConnection, tenantScope: TenantScope, driverId: number) {
    const tenantFilter = await getBookingTenantFilter(connection, tenantScope);
    const params = [...tenantFilter.params, driverId, ...ACTIVE_BOOKING_STATUSES];
    const [rows]: any = await connection.query(
        `SELECT hb.id, hb.booking_dates, hb.booking_date, hb.from_timestamp, hb.to_timestamp,
                hb.driver_id AS assigned_driver_id, hb.status
         FROM hearse_bookings hb
         LEFT JOIN hearses h ON h.id = hb.hearse_id
         WHERE ${tenantFilter.clause}
           AND hb.driver_id = ?
           AND hb.status IN (${ACTIVE_BOOKING_STATUSES.map(() => '?').join(', ')})
         FOR UPDATE`,
        params
    );
    return rows as any[];
}

async function assertDriverAvailable(
    connection: PoolConnection,
    tenantScope: NonNullable<ReturnType<typeof getTenantScope>>,
    driverId: number,
    dates: string[],
    excludedBookingId?: number,
    ignoredStandbyDate?: string
): Promise<void> {
    const [standbyRows]: any = await connection.query(
        'SELECT lineup_date FROM hearse_daily_lineups WHERE tenant_key = ? AND standby_driver_id = ? FOR UPDATE',
        [tenantScope.key, driverId]
    );
    if (standbyRows.some((row: any) => {
        const standbyDate = row.lineup_date instanceof Date
            ? row.lineup_date.toISOString().slice(0, 10)
            : String(row.lineup_date).slice(0, 10);
        return standbyDate !== ignoredStandbyDate && dates.includes(standbyDate);
    })) {
        throw new LineupError(409, 'This driver is on standby for one of the selected booking dates.');
    }

    const assignedBookings = await getTenantBookings(connection, tenantScope, driverId);
    const conflict = assignedBookings.find((booking) => {
        if (Number(booking.id) === excludedBookingId) return false;
        return extractRowDates(booking).some((date) => dates.includes(date));
    });
    if (conflict) throw new LineupError(409, 'This driver is already assigned to another booking on one of these dates.');
}

async function assertRegisteredNameAvailable(
    connection: PoolConnection,
    tenantScope: NonNullable<ReturnType<typeof getTenantScope>>,
    driverName: string,
    dates: string[],
    excludedBookingId?: number
): Promise<void> {
    const tenantFilter = await getBookingTenantFilter(connection, tenantScope);
    const params = [...tenantFilter.params, driverName, ...ACTIVE_BOOKING_STATUSES];
    const [rows]: any = await connection.query(
        `SELECT hb.id, hb.booking_dates, hb.booking_date, hb.from_timestamp, hb.to_timestamp
           FROM hearse_bookings hb
           LEFT JOIN drivers d ON d.id = hb.driver_id
          WHERE ${tenantFilter.clause}
            AND LOWER(TRIM(COALESCE(NULLIF(hb.manual_driver_name, ''), d.full_name))) = LOWER(TRIM(?))
            AND hb.status IN (${ACTIVE_BOOKING_STATUSES.map(() => '?').join(', ')})
          FOR UPDATE`,
        params
    );
    const conflict = (rows as any[]).some((booking) => {
        if (Number(booking.id) === excludedBookingId) return false;
        return extractRowDates(booking).some((date) => dates.includes(date));
    });
    if (conflict) throw new LineupError(409, 'This registered driver is already assigned to another booking on one of these dates.');
}

export const getDailyLineup = asyncHandler(async (req: Request, res: Response) => {
    const tenantScope = requireTenant(req, res);
    if (!tenantScope) return;
    const date = dateParam(req.query.date);
    if (!date) {
        res.status(400).json({ success: false, message: 'Provide a valid lineup date in YYYY-MM-DD format.' });
        return;
    }
    try {
        const pool = await getHearsePool();
        const [rows]: any = await pool.query(
            'SELECT standby_driver_id, standby_driver_name FROM hearse_daily_lineups WHERE tenant_key = ? AND lineup_date = ?',
            [tenantScope.key, date]
        );
        res.json({
            success: true,
            date,
            standby_driver_id: rows[0]?.standby_driver_id ?? null,
            standby_driver_name: rows[0]?.standby_driver_name ?? null,
        });
    } catch (error) {
        sendError(res, error, 'Unable to load the daily driver lineup.');
    }
});

export const saveStandbyDriver = asyncHandler(async (req: Request, res: Response) => {
    const tenantScope = requireTenant(req, res);
    if (!tenantScope) return;
    const date = dateParam(req.body.date);
    const driverId = req.body.driver_id == null || req.body.driver_id === '' ? null : Number(req.body.driver_id);
    const rawDriverName = req.body.driver_name;
    if (rawDriverName != null && typeof rawDriverName !== 'string') {
        res.status(400).json({ success: false, message: 'Standby driver name must be text.' });
        return;
    }
    const driverName = typeof rawDriverName === 'string' ? rawDriverName.trim() : '';
    if (!date
        || (driverId !== null && (!Number.isInteger(driverId) || driverId < 1))
        || driverName.length > 200) {
        res.status(400).json({ success: false, message: 'Provide a valid date and standby driver.' });
        return;
    }
    const connection = await getHearseConnection();
    try {
        await connection.beginTransaction();
        if (driverId !== null) {
            await lockDriver(connection, driverId);
            await assertDriverAvailable(connection, tenantScope, driverId, [date], undefined, date);
        }
        if (driverId !== null || driverName) {
            await connection.query(
                `INSERT INTO hearse_daily_lineups (tenant_key, lineup_date, standby_driver_id, standby_driver_name)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   standby_driver_id = VALUES(standby_driver_id),
                   standby_driver_name = VALUES(standby_driver_name)`,
                [tenantScope.key, date, driverId, driverName || null]
            );
        } else {
            await connection.query(
                'DELETE FROM hearse_daily_lineups WHERE tenant_key = ? AND lineup_date = ?',
                [tenantScope.key, date]
            );
        }
        await connection.commit();
        await invalidateHearseCache(req);
        await emitHearseDataChanged(req, 'standby_driver_updated', { date, driverId, driverName: driverName || null });
        res.json({ success: true, date, standby_driver_id: driverId, standby_driver_name: driverName || null });
    } catch (error) {
        await connection.rollback();
        sendError(res, error, 'Unable to save the standby driver.');
    } finally {

        connection.release();

    }
});

export const assignBookingLineup = asyncHandler(async (req: Request, res: Response) => {
    const tenantScope = requireTenant(req, res);
    if (!tenantScope) return;
    const bookingId = Number(req.params.booking_id);
    const driverId = req.body.driver_id == null || req.body.driver_id === '' ? null : Number(req.body.driver_id);
    const manualDriverName = String(req.body.driver_name || '').trim();
    const registeredDriverKey = String(req.body.registered_driver_key || '').trim();
    const assistantName = String(req.body.assistant_name || '').trim();
    if (!Number.isInteger(bookingId) || bookingId < 1
        || (driverId !== null && (!Number.isInteger(driverId) || driverId < 1))
        || manualDriverName.length > 200 || assistantName.length > 200 || registeredDriverKey.length > 200) {
        res.status(400).json({ success: false, message: 'Enter valid booking, driver and assistant details.' });
        return;
    }
    if (driverId !== null && manualDriverName) {
        res.status(400).json({ success: false, message: 'Choose a driver or enter a driver name, not both.' });
        return;
    }

    const connection = await getHearseConnection();
    try {
        await connection.beginTransaction();
        const tenantFilter = await getBookingTenantFilter(connection, tenantScope);
        const [bookingRows]: any = await connection.query(
            `SELECT id, booking_dates, booking_date, from_timestamp, to_timestamp, status
             FROM hearse_bookings hb
             WHERE hb.id = ? AND ${tenantFilter.clause} FOR UPDATE`,
            [bookingId, ...tenantFilter.params]
        );
        const booking = bookingRows[0];
        if (!booking) throw new LineupError(404, 'Booking not found for this tenant.');
        const dates = extractRowDates(booking);
        if (!dates.length) throw new LineupError(400, 'This booking has no valid scheduled dates.');
        if (driverId !== null) {
            await lockDriver(connection, driverId);
            await assertDriverAvailable(connection, tenantScope, driverId, dates, bookingId);
        } else if (registeredDriverKey && manualDriverName) {
            await assertRegisteredNameAvailable(connection, tenantScope, manualDriverName, dates, bookingId);
        }
        await connection.query(
            `UPDATE hearse_bookings hb
             SET driver_id = ?, manual_driver_name = ?, assistant_name = ?, updated_at = ?
             WHERE hb.id = ? AND ${tenantFilter.clause}`,
            [driverId, driverId === null ? manualDriverName || null : null, assistantName || null, new Date(), bookingId, ...tenantFilter.params]
        );
        await connection.commit();
        await invalidateHearseCache(req);
        await emitHearseDataChanged(req, 'booking_lineup_updated', { bookingId, driverId, driverName: manualDriverName || null });
        res.json({
            success: true,
            booking_id: bookingId,
            driver_id: driverId,
            driver_name: driverId === null ? manualDriverName || null : null,
            assistant_name: assistantName || null,
        });
    } catch (error) {
        await connection.rollback();
        sendError(res, error, 'Unable to save the booking lineup.');
    } finally {
        connection.release();
    }
});

/**
 * POST /hearse-lineups/send-sms
 * Send the day's driver lineup (SMS) to every available driver for the given date.
 * Body: { date: 'YYYY-MM-DD', driverMessages: [{ driver_id, message }] }
 * If driverMessages is omitted, falls back to a single message for all drivers.
 */
export const sendSmsLineup = asyncHandler(async (req: Request, res: Response) => {
    const tenantScope = requireTenant(req, res);
    if (!tenantScope) return;
    const date = dateParam(req.body.date);
    const driverMessagesRaw = req.body.driverMessages;
    const requestedDriverIds = Array.isArray(req.body.driver_ids) ? req.body.driver_ids : [];
    const driverRecipientsRaw = Array.isArray(req.body.driver_recipients) ? req.body.driver_recipients : [];
    const singleMessage = String(req.body.message || '').trim();

    if (!date) {
        res.status(400).json({ success: false, message: 'Provide a valid lineup date (YYYY-MM-DD).' });
        return;
    }

    try {
        const pool = await getHearsePool();
        const [drivers]: any = await pool.query(
            `SELECT id AS driver_id, full_name AS driver_name, phone AS driver_phone
               FROM drivers
              ORDER BY full_name ASC`
        );
        const driverList = Array.isArray(drivers) ? (drivers as any[]) : [];
        const driverMap = Object.fromEntries(driverList.map(d => [String(d.driver_id), d]));

        let targetDrivers: any[] = [];
        let messagesByDriver: Map<string, string> = new Map();

        if (Array.isArray(driverMessagesRaw) && driverMessagesRaw.length > 0) {
            // Per-driver messages
            targetDrivers = driverList.filter((d) =>
                driverMessagesRaw.some((m: any) => Number(d.driver_id) === m.driver_id)
            );
            for (const m of driverMessagesRaw) {
                const driver = driverMap[String(m.driver_id)];
                if (driver && String(driver.driver_phone || '').trim()) {
                    messagesByDriver.set(String(m.driver_id), String(m.message || '').trim());
                }
            }
        } else if (requestedDriverIds.length > 0 && singleMessage) {
            // Explicit selections are respected when the sender checks drivers.
            const requested = new Set(requestedDriverIds.map((id: any) => String(id)));
            targetDrivers = driverList.filter((d) => requested.has(String(d.driver_id)) && String(d.driver_phone || '').trim());
            driverRecipientsRaw.forEach((recipient: any) => {
                const key = String(recipient?.driver_id ?? recipient?.driver_key ?? '');
                const phone = String(recipient?.driver_phone || recipient?.phone || '').trim();
                if (requested.has(key) && phone && !targetDrivers.some((driver: any) => String(driver.driver_id) === key)) {
                    targetDrivers.push({ driver_id: key, driver_name: String(recipient?.driver_name || 'Driver'), driver_phone: phone });
                }
            });
            for (const d of targetDrivers) {
                messagesByDriver.set(String(d.driver_id), singleMessage);
            }
        } else if (singleMessage) {
            // With no explicit selection, send only to drivers assigned to a
            // booking on this date. This keeps a lineup from going to every
            // registered driver in the tenant.
            const tenantFilter = await getBookingTenantFilter(pool, tenantScope);
            const [assignedRows]: any = await pool.query(
                `SELECT DISTINCT hb.driver_id, hb.manual_driver_name, hb.assigned_driver_name
                   FROM hearse_bookings hb
                  WHERE ${tenantFilter.clause}
                    AND hb.status IN (${ACTIVE_BOOKING_STATUSES.map(() => '?').join(', ')})
                    AND (DATE(hb.booking_date) = ? OR hb.booking_dates LIKE ?)`,
                [...tenantFilter.params, ...ACTIVE_BOOKING_STATUSES, date, `%${date}%`]
            );
            const assignedIds = new Set((assignedRows || []).map((row: any) => String(row.driver_id)));
            const assignedNames = new Set((assignedRows || [])
                .flatMap((row: any) => [row.manual_driver_name, row.assigned_driver_name])
                .filter(Boolean)
                .map((name: any) => String(name).trim().toLowerCase()));
            targetDrivers = driverList.filter((d) => (
                (assignedIds.has(String(d.driver_id)) || assignedNames.has(String(d.driver_name || '').trim().toLowerCase()))
                && String(d.driver_phone || '').trim()
            ));
            const recipientDrivers = driverRecipientsRaw
                .map((recipient: any) => ({
                    driver_id: recipient?.driver_id ?? recipient?.driver_key ?? recipient?.driver_name,
                    driver_name: String(recipient?.driver_name || '').trim(),
                    driver_phone: String(recipient?.driver_phone || recipient?.phone || '').trim(),
                }))
                .filter((recipient: any) => recipient.driver_name && recipient.driver_phone)
                .filter((recipient: any) => (
                    assignedIds.has(String(recipient.driver_id))
                    || assignedNames.has(recipient.driver_name.toLowerCase())
                ));
            const existingTargetKeys = new Set(targetDrivers.map((driver: any) => String(driver.driver_id)));
            recipientDrivers.forEach((recipient: any) => {
                if (!existingTargetKeys.has(String(recipient.driver_id))) targetDrivers.push(recipient);
            });
            for (const d of targetDrivers) {
                if (String(d.driver_phone || '').trim()) {
                    messagesByDriver.set(String(d.driver_id), singleMessage);
                }
            }
        } else {
            res.status(400).json({ success: false, message: 'Provide either driverMessages array or a single message.' });
            return;
        }

        const smsUrl = (process.env.SMS_SERVICE_URL || 'http://restpoint_sms_service:8080').replace(/\/+$/, '');
        const results = [];
        let sent = 0;

        for (const driver of targetDrivers) {
            const phone = String(driver.driver_phone || '').trim();
            const message = messagesByDriver.get(String(driver.driver_id)) || singleMessage;
            if (!phone) {
                results.push({ driver_id: driver.driver_id, driver_name: driver.driver_name, status: 'skipped', reason: 'no phone number' });
                continue;
            }
            try {
                await axios.post(`${smsUrl}/send-sms`, { recipient: phone, message }, { timeout: 8000 });
                results.push({ driver_id: driver.driver_id, driver_name: driver.driver_name, phone, status: 'sent' });
                sent += 1;
            } catch (error: any) {
                results.push({
                    driver_id: driver.driver_id,
                    driver_name: driver.driver_name,
                    phone,
                    status: 'error',
                    error: error?.message || String(error),
                });
            }
        }
        await invalidateHearseCache(req);
        await emitHearseDataChanged(req, 'hearse_sms_lineup_sent', { date, sent, total: targetDrivers.length });
        res.json({ success: true, date, total: targetDrivers.length, sent, results });
    } catch (error) {
        sendError(res, error, 'Unable to send the SMS lineup.');
    }
});

/**
 * POST /hearse-lineups/send-whatsapp
 * Send the prepared lineup through the WhatsApp Cloud API. The access token
 * remains server-side; the browser only submits the assigned recipients.
 */
export const sendWhatsAppLineup = asyncHandler(async (req: Request, res: Response) => {
    const tenantScope = requireTenant(req, res);
    if (!tenantScope) return;

    const date = dateParam(req.body.date);
    const message = String(req.body.message || '').trim();
    const recipients = Array.isArray(req.body.driver_recipients) ? req.body.driver_recipients : [];
    const token = process.env.WHATSAPP_CLOUD_API_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_CLOUD_API_VERSION || process.env.WHATSAPP_API_VERSION || 'v21.0';

    if (!date || !message) {
        res.status(400).json({ success: false, message: 'Provide a valid lineup date and message.' });
        return;
    }
    if (!token || !phoneNumberId) {
        res.status(503).json({ success: false, message: 'WhatsApp Cloud API is not configured on the hearse service.' });
        return;
    }

    const normalizePhone = (value: unknown): string => {
        const digits = String(value || '').replace(/\D/g, '');
        if (digits.startsWith('00')) return digits.slice(2);
        if (digits.startsWith('0')) return `254${digits.slice(1)}`;
        return digits;
    };
    const targetRecipients = recipients
        .map((recipient: any) => ({
            driver_id: recipient?.driver_id ?? recipient?.driver_key ?? null,
            driver_name: String(recipient?.driver_name || 'Driver').trim(),
            phone: normalizePhone(recipient?.driver_phone || recipient?.phone),
        }))
        .filter((recipient: any) => recipient.phone.length >= 10);

    if (!targetRecipients.length) {
        res.status(400).json({ success: false, message: 'No assigned driver with a valid phone number was provided.' });
        return;
    }

    const graphUrl = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`;
    const results: any[] = [];
    for (const recipient of targetRecipients) {
        try {
            const response = await axios.post(graphUrl, {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: recipient.phone,
                type: 'text',
                text: { preview_url: false, body: message },
            }, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                timeout: 15000,
            });
            results.push({ driver_id: recipient.driver_id, driver_name: recipient.driver_name, phone: recipient.phone, status: 'sent', message_id: response.data?.messages?.[0]?.id || null });
        } catch (error: any) {
            const apiMessage = error?.response?.data?.error?.message || error?.message || 'WhatsApp send failed';
            results.push({ driver_id: recipient.driver_id, driver_name: recipient.driver_name, phone: recipient.phone, status: 'error', error: apiMessage });
        }
    }

    const sent = results.filter((result) => result.status === 'sent').length;
    await emitHearseDataChanged(req, 'hearse_whatsapp_lineup_sent', { date, sent, total: results.length });
    res.json({ success: true, date, total: results.length, sent, results });
});
