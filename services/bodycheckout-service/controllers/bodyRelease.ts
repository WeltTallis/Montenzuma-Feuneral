
import { getKenyaTimeISO } from '../../../packages/shared-utils/dist/timestamps'
import { generateDatedCheckoutId } from '../utilities/generateCheckoutId';
import { getTenantDB, resolveDatabase } from '../../../shared/dbConfig';
import { ensureCourtOrderHoldTable } from '../../../shared/courtOrderHold';
import Logger from '@montezuma/shared-logger';
import { Request, Response, NextFunction } from 'express';
import * as Zod from 'zod';
import { enqueueSideEffect } from '../../app-global/utils/asyncSideEffectQueue';
import sharp from 'sharp';
import releaseBodySchema from '../utilities/releaseBodyValidation'


/**
 * Force a signature image into pure INK-BLUE ink on a transparent background.
 * Client pads draw with penColor #0f33e7, but flatten/palette PNG encoding
 * could darken the blue ink towards black. Rebuilding the pixels guarantees
 * every stored signature is always ink blue.
 */
async function toInkBlue(buffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const INK_BLUE = { r: 15, g: 51, b: 231 }; // #0f33e7 — same as the signature pad
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    const luminance = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    const ink = alpha * Math.min(1, Math.pow(1 - luminance, 0.45) * 1.13);
    out[i] = INK_BLUE.r;
    out[i + 1] = INK_BLUE.g;
    out[i + 2] = INK_BLUE.b;
    out[i + 3] = Math.round(Math.min(1, Math.max(0, ink)) * 255);

  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/**
 * Process a base64 signature and upload it to the centralized uploads service.
 * Returns the URL path of the uploaded signature, or the original data URL on failure.
 */
async function processAndUploadSignature(
  signatureData: string,
  tenantSlug: string,
  filenamePrefix: string
): Promise<string> {
  if (!signatureData) return null;

  // If it's already a URL path, return as-is
  if (signatureData.startsWith('/uploads/') || signatureData.startsWith('http')) {
    return signatureData;
  }

  // If it's a base64 data URL, process and save it
  if (signatureData.startsWith('data:image')) {
    try {
      const base64Data = signatureData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');

      // Force ink-blue color, then fit within 800x300 (no palette quantisation)
      const inkBuffer = await toInkBlue(buffer);
      const processedBuffer = await sharp(inkBuffer)
        .resize(800, 300, { fit: 'inside', withoutEnlargement: true })
        .png({ compressionLevel: 9 })
        .toBuffer();

      // Save directly to global uploads folder
      const fs = await import('fs');
      const path = await import('path');
      const globalUploadsDir = process.env.GLOBAL_UPLOADS_DIR || process.env.UPLOADS_BASE_DIR || '/opt/storage/uploads';
      const signatureDir = path.join(globalUploadsDir, tenantSlug || 'system', 'signatures');

      // Ensure directory exists
      await fs.promises.mkdir(signatureDir, { recursive: true });

      // Save the PNG file
      const filename = `${filenamePrefix}_${Date.now()}.png`;
      const fullPath = path.join(signatureDir, filename);
      await fs.promises.writeFile(fullPath, processedBuffer);

      // Create URL path
      const urlPath = `/uploads/${tenantSlug || 'system'}/signatures/${filename}`;

      Logger.info(`[RELEASE] Signature saved directly to disk: ${urlPath}`);
      return urlPath;
    } catch (error: any) {
      Logger.warn(`[RELEASE] Failed to process signature: ${error.message}`);
      return signatureData; // Fallback to raw data
    }
  }

  return signatureData;
}



// ─── Kenya-time helpers ──────────────────────────────────────────────────────
// The whole platform stores timestamps in Kenya wall time (see
// packages/shared-utils/src/timestamps.ts — getKenyaTimeISO returns
// 'YYYY-MM-DD HH:mm:ss' for Africa/Nairobi). Africa/Nairobi is UTC+3 with NO
// daylight saving, so a fixed +3h shift on the UTC clock is always exact.
const KENYA_OFFSET_MS = 3 * 60 * 60 * 1000;

/** A Date whose UTC fields read as the CURRENT Kenya wall clock. */
const kenyaNow = (): Date => new Date(Date.now() + KENYA_OFFSET_MS);

// Helper function to format date for MySQL (YYYY-MM-DD)
const formatDateForMySQL = (dateStr?: string): string | null => {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  // Plain calendar dates ('YYYY-MM-DD…' — what the release form sends) carry
  // no time component: slice the string directly. Round-tripping them through
  // new Date() re-encodes in UTC and can shift the calendar day for inputs
  // outside UTC.
  const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  if (dateMatch) return dateMatch[1];
  try {
    const date = new Date(s);
    if (isNaN(date.getTime())) return null;
    // Full ISO instant: read the KENYA calendar day, not the UTC one.
    return new Date(date.getTime() + KENYA_OFFSET_MS).toISOString().split('T')[0];
  } catch {
    return null;
  }
};



// POST /body-release/checkout - Create new release
export const releaseBodyController = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  let releaseConnection: any = null;
  try {
    const tenantSlug = req.headers['x-tenant-slug'] as string
      || req.headers['X-tenant-slug'] as string
      || (req as any).tenantSlug;

    if (!tenantSlug) {
      res.status(400).json({
        success: false,
        message: 'Tenant slug is required'
      });
      return;
    }

    // Validate request body
    const validatedData = releaseBodySchema.parse(req.body);
    const admissionNumber = String(validatedData.admission_number || '').trim();
    if (!admissionNumber) {
      res.status(400).json({ success: false, message: 'Admission number is required to release a deceased' });
      return;
    }

    const dbName = await resolveDatabase(tenantSlug);
    if (!dbName) {
      res.status(400).json({
        success: false,
        message: 'No database configured for this tenant'
      });
      return;
    }
    await ensureCourtOrderHoldTable(dbName);
    const db = await getTenantDB(dbName);
    releaseConnection = await db.getConnection();
    await releaseConnection.beginTransaction();

    const [deceasedRows] = await releaseConnection.execute(
      `SELECT deceased_id, admission_number
       FROM deceased
       WHERE UPPER(TRIM(admission_number)) = UPPER(TRIM(?))
       LIMIT 1
       FOR UPDATE`,
      [admissionNumber]
    );
    const deceased = (deceasedRows as any[])[0];
    if (!deceased) {
      await releaseConnection.rollback();
      releaseConnection.release();
      releaseConnection = null;
      res.status(404).json({ success: false, message: 'Deceased record not found for this admission number' });
      return;
    }

    const [activeHolds] = await releaseConnection.execute(
      `SELECT court_order_reference
       FROM deceased_court_order_holds
       WHERE is_on_hold = 1
         AND (deceased_id = ? OR UPPER(TRIM(admission_number)) = UPPER(TRIM(?)))
       LIMIT 1
       FOR UPDATE`,
      [deceased.deceased_id, admissionNumber]
    );
    if ((activeHolds as any[]).length > 0) {
      await releaseConnection.rollback();
      releaseConnection.release();
      releaseConnection = null;
      res.status(409).json({
        success: false,
        code: 'COURT_ORDER_HOLD',
        message: 'Release is blocked: this deceased is on hold under a court order',
      });
      return;
    }

    // Generate release ID
    const releaseId = generateDatedCheckoutId();
    Logger.info(`[DISPATCH] Generated DISPATCH  ID: ${releaseId} for tenant: ${tenantSlug}`);

    // Get current datetime in KENYA wall time (platform convention — the old
    // UTC value made created_at and the deceased register's dispatch_date
    // fallback "yesterday" for anything recorded between 00:00 and 02:59
    // Nairobi time).
    const currentDateTime = getKenyaTimeISO();


    // Process signatures through centralized upload service
    // This uploads signatures to /opt/storage/uploads/{tenant}/signatures/ instead of storing inline
    let processedSignature = validatedData.signature || null;
    let processedStaffSignature = validatedData.staff_signature || null;

    if (validatedData.signature && validatedData.signature.startsWith('data:image')) {
      processedSignature = await processAndUploadSignature(
        validatedData.signature,
        tenantSlug,
        `release_${releaseId}_kin`
      );
    }

    if (validatedData.staff_signature && validatedData.staff_signature.startsWith('data:image')) {
      processedStaffSignature = await processAndUploadSignature(
        validatedData.staff_signature,
        tenantSlug,
        `release_${releaseId}_staff`
      );
    }

    // Prepare data for insertion with properly formatted dates
    // Map frontend's "released_by" to the DB "staff_name" column.
    // If staff_name is also supplied, prefer it; otherwise use released_by.
    const officerName = validatedData.staff_name || validatedData.released_by || null;

    const releaseData = {
      release_id: releaseId,
      tenant_slug: tenantSlug,
      admission_number: validatedData.admission_number || null,
      name_of_deceased: validatedData.name_of_deceased || null,
      next_kin: validatedData.next_kin,
      id_number: validatedData.id_number,
      tell_number: validatedData.tell_number,
      relationship: validatedData.relationship || null,
      date_of_removal: formatDateForMySQL(validatedData.date_of_removal || validatedData.release_date),
      time_of_removal: validatedData.time_of_removal || currentDateTime.slice(11, 19),
      permit_number: validatedData.permit_number || null,
      mode_of_transport: validatedData.mode_of_transport || null,
      final_destination: validatedData.final_destination || null,
      plate_number: validatedData.plate_number || null,
      terms_accepted: validatedData.terms_accepted ? 1 : 0,
      everything_paid: validatedData.everything_paid ? 1 : 0,
      signature: processedSignature,
      staff_name: officerName,
      staff_signature: processedStaffSignature,
      received_by: validatedData.received_by || officerName || null,
      items_returned: validatedData.items_returned || null,
      notes: validatedData.notes || null,
      created_at: currentDateTime
    };

    // Log the formatted data for debugging
    Logger.info(`[RELEASE] Formatted date_of_removal: ${releaseData.date_of_removal}`);
    Logger.info(`[RELEASE] Formatted time_of_removal: ${releaseData.time_of_removal}`);
    Logger.info(`[RELEASE] Formatted created_at: ${releaseData.created_at}`);

    // Save to database — resolve the slug the same way the deceased lookup flow does:
    // resolveDatabase understands raw db names, main tenant slugs AND branch slugs
    // (e.g. `org-home-nairobi`), then getTenantDB pools the resolved database name.
    // NEVER pass the raw slug to getTenantDB — a branch slug is not a database name.
    const query = `
      INSERT INTO body_releases (
        release_id, tenant_slug, admission_number, name_of_deceased,
        next_kin, id_number, tell_number, relationship,
        date_of_removal, time_of_removal, permit_number, mode_of_transport,
        final_destination, plate_number,
        terms_accepted, everything_paid, signature, staff_name, staff_signature,
        received_by, items_returned, notes,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      releaseData.release_id,
      releaseData.tenant_slug,
      releaseData.admission_number,
      releaseData.name_of_deceased,
      releaseData.next_kin,
      releaseData.id_number,
      releaseData.tell_number,
      releaseData.relationship,
      releaseData.date_of_removal,
      releaseData.time_of_removal,
      releaseData.permit_number,
      releaseData.mode_of_transport,
      releaseData.final_destination,
      releaseData.plate_number,
      releaseData.terms_accepted,
      releaseData.everything_paid,
      releaseData.signature,
      releaseData.staff_name,
      releaseData.staff_signature,
      releaseData.received_by,
      releaseData.items_returned,
      releaseData.notes,
      releaseData.created_at
    ];

    await releaseConnection.execute(query, params);
    Logger.info(`[RELEASE] Successfully created release: ${releaseId} in database: ${dbName}`);

    // ── SYNC THE DECEASED REGISTER (authoritative) ──────────────────────────
    // The status MUST flip to Released in the same tenant database the release
    // row was just written to. Relying only on the cross-service call below
    // left every list and profile showing the OLD status: that call goes over
    // HTTP, and any failure (wrong internal host/port, service restart,
    // timeout) was swallowed to the log — so the release looked successful
    // while the deceased register never changed.
    if (validatedData.admission_number) {
      const admissionNumber = String(validatedData.admission_number).trim();
      const releaseDate = releaseData.date_of_removal || currentDateTime.slice(0, 10);
      const [deceasedColumns]: any = await releaseConnection.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'deceased'`
      );
      const availableColumns = new Set((deceasedColumns as Array<{ COLUMN_NAME: string }>).map((column) => column.COLUMN_NAME));
      if (!availableColumns.has('body_status')) {
        throw new Error('The deceased table is missing its body_status column');
      }
      const assignments = ["body_status = 'Released'"];
      const updateValues: unknown[] = [];
      if (availableColumns.has('release_status')) assignments.push("release_status = 'released'");
      if (availableColumns.has('admission_status')) assignments.push("admission_status = 'released'");
      if (availableColumns.has('dispatch_date')) {
        assignments.push('dispatch_date = COALESCE(dispatch_date, ?)');
        updateValues.push(releaseDate);
      }
      if (availableColumns.has('updated_at')) {
        assignments.push('updated_at = ?');
        updateValues.push(currentDateTime);
      }
      updateValues.push(admissionNumber, admissionNumber);
      const [matchingRows]: any = await releaseConnection.execute(
        'SELECT deceased_id FROM deceased WHERE admission_number = ? OR TRIM(admission_number) = ? LIMIT 1 FOR UPDATE',
        [admissionNumber, admissionNumber]
      );
      if (!(matchingRows as unknown[]).length) {
        const syncError: any = new Error(`No deceased row matched admission number ${admissionNumber}`);
        syncError.code = 'DECEASED_NOT_FOUND';
        throw syncError;
      }
      await releaseConnection.execute(
        `UPDATE deceased SET ${assignments.join(', ')} WHERE admission_number = ? OR TRIM(admission_number) = ?`,
        updateValues
      );
      Logger.info(`[RELEASE] Deceased register set to Released for ${admissionNumber}`);
    }

    await releaseConnection.commit();
    releaseConnection.release();
    releaseConnection = null;

    const sideEffects = [
      enqueueSideEffect({
        kind: 'sms',
        payload: {
          phone: releaseData.tell_number,
          tenantSlug,
          event: 'body release confirmation',
          message: `Montenzuma Monalisa Funeral Home: Dear ${releaseData.next_kin}, we wish to let you know that the body of ${releaseData.name_of_deceased || 'your loved one'} has been successfully released to you .  The  final  Destination  is   ${releaseData.final_destination ? `  ${releaseData.final_destination}` : ''}Thank you for trusting us to care for your loved one. We wish you and your family strength during this difficult time. Our   hearts  are  with you `,
        },
      }),
      enqueueSideEffect({
        kind: 'body-released',
        payload: {
          tenantSlug,
          data: {
            id: `body - release - ${releaseId} `,
            admissionNumber: validatedData.admission_number || '',
            nameOfDeceased: validatedData.name_of_deceased || '',
            nextOfKin: validatedData.next_kin,
            dateOfRemoval: validatedData.date_of_removal || '',
            modeOfTransport: validatedData.mode_of_transport || '',
            title: 'Body Released',
            message: `Body released: ${validatedData.name_of_deceased || validatedData.admission_number} `,
            type: 'release',
            priority: 'high',
            fullContent: `Release ID: ${releaseId} \nDeceased: ${validatedData.name_of_deceased || 'N/A'} \nNext of Kin: ${validatedData.next_kin} \nDate: ${validatedData.date_of_removal || 'N/A'} \nTransport: ${validatedData.mode_of_transport || 'N/A'} `,
          },
        },
      }),
    ];
    if (validatedData.admission_number) {
      sideEffects.push(enqueueSideEffect({
        kind: 'cache-clear',
        payload: { serviceName: 'deceased-service', scopes: [tenantSlug] },
      }));
    }
    void Promise.allSettled(sideEffects).then((results) => {
      results.filter((result) => result.status === 'rejected').forEach((result) => {
        Logger.warn(`[RELEASE] Failed to enqueue a post - release side effect: ${(result as PromiseRejectedResult).reason?.message || 'unknown error'} `);
      });
    });

    res.status(201).json({
      success: true,
      message: 'Body release created successfully',
      data: {
        release_id: releaseData.release_id,
        admission_number: releaseData.admission_number,
        name_of_deceased: releaseData.name_of_deceased,
        created_at: releaseData.created_at
      }
    });
  } catch (error: any) {
    if (releaseConnection) {
      await releaseConnection.rollback().catch(() => { });
      releaseConnection.release();
    }
    Logger.error({
      message: 'Error creating body release',
      error: error.message,
      stack: error.stack
    });

    if (error instanceof Zod.ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.issues
      });
      return;
    }

    // Check for database-specific errors
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({
        success: false,
        message: 'A release with this ID already exists'
      });
      return;
    }

    if (error.code === 'ER_NO_REFERENCED_ROW' || error.code === 'ER_NO_REFERENCED_ROW_2') {
      res.status(400).json({
        success: false,
        message: 'Invalid admission number or deceased record not found'
      });
      return;
    }

    if (error.code === 'DECEASED_NOT_FOUND') {
      res.status(404).json({ success: false, message: 'Admission number was not found; no release was recorded' });
      return;
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
