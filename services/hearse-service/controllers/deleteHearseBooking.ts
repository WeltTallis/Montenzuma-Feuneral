import { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { safeQuery } from '../database';
import { invalidateHearseCache } from '../utilities/hearseCache';

const headerValue = (req: Request, name: string): string | null => {
    const value = (req.headers as any)[name];
    return Array.isArray(value) ? String(value[0]) : value == null ? null : String(value);
};

/** Delete one hearse booking, scoped to the current tenant. */
export const deleteHearseBooking = asyncHandler(async (req: Request, res: Response) => {
    const bookingId = String(req.params.booking_id || req.body?.booking_id || '').trim();
    const bookingCode = String(req.body?.booking_code || bookingId).trim();
    const deceasedId = String(req.body?.deceased_id || req.query?.deceased_id || '').trim();
    const tenantId = headerValue(req, 'x-tenant-id') || req.body?.tenant_id || (req as any).tenant?.id || (req as any).tenant?.tenant_id;
    const tenantSlug = headerValue(req, 'x-tenant-slug') || req.body?.tenant_slug || (req as any).tenantSlug || (req as any).tenant?.tenant_slug;

    if (!bookingId || (!tenantId && !tenantSlug)) {
        res.status(400).json({ status: 'error', message: 'A valid booking and tenant are required.' });
        return;
    }

    const tenantClause = tenantId
        ? '(tenant_id = ? OR (tenant_id IS NULL AND tenant_db_name = ?))'
        : 'tenant_db_name = ?';
    const tenantParams = tenantId ? [tenantId, tenantSlug || ''] : [tenantSlug];
    const deceasedClause = deceasedId ? ' AND deceased_id = ?' : '';
    let result: any;
    try {
        [result] = await safeQuery(
            `DELETE FROM hearse_bookings
             WHERE (CAST(id AS CHAR) = ? OR booking_code = ?)${deceasedClause} AND ${tenantClause}`,
            [bookingId, bookingCode, ...(deceasedId ? [deceasedId] : []), ...tenantParams]
        );
    } catch (error: any) {
        console.error('[hearse-service] delete booking query failed', {
            bookingId,
            bookingCode,
            deceasedId: deceasedId || null,
            tenantId: tenantId || null,
            tenantSlug: tenantSlug || null,
            message: error?.message,
            code: error?.code,
            sqlState: error?.sqlState,
        });
        throw error;
    }

    if (!result?.affectedRows) {
        res.status(404).json({ status: 'error', message: 'Booking not found for this tenant.' });
        return;
    }

    await invalidateHearseCache(req);
    res.json({ status: 'success', message: 'Hearse booking deleted.', booking_id: bookingId });
});

