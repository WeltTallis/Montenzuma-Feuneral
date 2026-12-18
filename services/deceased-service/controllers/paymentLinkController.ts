import axios from 'axios';
import { createHash, randomBytes } from 'crypto';
import { Request, Response } from 'express';
import { resolveDatabase, safeTenantExecute, safeTenantQuery } from '../../../shared/dbConfig';
import { loadChargesForDeceased, loadPaymentsForDeceased } from './charges/chargesControl';
import { runDeceasedMigrations } from '../services/migrationRunner';
import { pickAs, tableColumns } from '../utils/tenantSchema';

const LINK_LIFETIME_DAYS = 7;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const KES = 'KES';

type TenantRequest = Request & { tenantSlug?: string; tenant?: { db_name?: string } };

const tenantSlugFromRequest = (req: TenantRequest): string => {
  const tenant = req.tenantSlug ||
    req.headers['x-tenant-slug'] ||
    req.headers['x-slug'];
  return String(Array.isArray(tenant) ? tenant[0] : tenant || '').trim();
};

const tenantContext = async (req: TenantRequest, migrate = false) => {
  const tenantSlug = tenantSlugFromRequest(req);
  if (!tenantSlug || tenantSlug === 'system_shared') return null;

  const dbName = req.tenant?.db_name || await resolveDatabase(tenantSlug);
  if (!dbName) return null;
  if (migrate) await runDeceasedMigrations(dbName);
  return { tenantSlug, dbName };
};

const findDeceased = async (dbName: string, deceasedId: string) => {
  const columns = await tableColumns(dbName, 'deceased');
  if (!columns.has('deceased_id')) return null;

  const fields = ['deceased_id', 'full_name', 'admission_number', 'date_admitted', 'created_at'];
  const projection = fields.map((field) => pickAs(columns, field, field)).join(', ');
  const deletedFilter = columns.has('is_deleted')
    ? ' AND (is_deleted = FALSE OR is_deleted IS NULL)'
    : '';
  const rows: any[] = await safeTenantQuery(
    dbName,
    `SELECT ${projection} FROM deceased WHERE deceased_id = ?${deletedFilter} LIMIT 1`,
    [deceasedId],
  ) || [];
  return rows[0] || null;
};

const tokenHash = (token: string): string => createHash('sha256').update(token).digest('hex');
const isReceivedPayment = (payment: any): boolean =>
  !['pending', 'failed', 'refunded'].includes(String(payment?.status || '').toLowerCase());

const getKesTotals = async (dbName: string, deceasedId: string) => {
  const [charges, payments] = await Promise.all([
    loadChargesForDeceased(dbName, deceasedId),
    loadPaymentsForDeceased(dbName, deceasedId),
  ]);
  const kesCharges = charges.filter((charge) => String(charge.currency || KES).toUpperCase() === KES);
  const billed = kesCharges.reduce((total, charge) => total + (Number(charge.amount ?? charge.charge_amount) || 0), 0);
  const paid = payments
    .filter((payment) => {
      const isMpesa = /m[\s-]?pesa|mobile[\s_-]?money/i.test(String(payment.payment_method || ''));
      const currency = isMpesa ? KES : String(payment.currency || KES).toUpperCase();
      return currency === KES && isReceivedPayment(payment);
    })
    .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);

  return {
    billed,
    paid,
    balance: Math.max(0, billed - paid),
    items: kesCharges.map((charge) => ({
      description: String(charge.charge_type || 'Service'),
      amount: Number(charge.amount ?? charge.charge_amount) || 0,
    })),
  };
};

const initiateStkPush = async (
  tenantSlug: string,
  deceasedId: string,
  deceased: any,
  amount: number,
  phoneNumber: string,
  payerName: string,
) => {
  const admissionNumber = String(deceased.admission_number || deceasedId);
  const accountReference = admissionNumber.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || deceasedId.slice(0, 12);
  const mpesaBaseUrl = String(process.env.MPESA_SERVICE_URL || 'http://restpoint_mpesa_service:4040').replace(/\/+$/, '');
  return axios.post(
    `${mpesaBaseUrl}/api/v1/stkpush`,
    {
      amount: String(amount),
      phoneNumber,
      accountReference,
      transactionDesc: `Payment ${admissionNumber}`.slice(0, 30),
      deceasedId,
      admissionNumber,
      payerName,
      tenantSlug,
    },
    { timeout: 30000 },
  );
};

const mpesaFailure = (res: Response, error: any): Response => {
  const status = axios.isAxiosError(error) && error.response?.status
    ? Math.min(Math.max(error.response.status, 400), 599)
    : 502;
  console.error('[DECEASED] Failed to start M-Pesa payment:', error?.response?.data || error?.message || error);
  return res.status(status).json({
    success: false,
    message: 'M-Pesa could not start the payment request. Please try again.',
  });
};

const activeLinkForToken = async (dbName: string, token: string) => {
  if (!TOKEN_PATTERN.test(token)) return null;
  const rows: any[] = await safeTenantQuery(
    dbName,
    `SELECT link_id, deceased_id, expires_at
       FROM deceased_payment_links
      WHERE token_hash = ? AND revoked_at IS NULL
      LIMIT 1`,
    [tokenHash(token)],
  ) || [];
  const link = rows[0];
  if (!link) return null;
  if (new Date(link.expires_at).getTime() <= Date.now()) return { expired: true };
  return link;
};

const invalidLink = (res: Response, expired = false): Response =>
  res.status(expired ? 410 : 404).json({
    success: false,
    message: expired ? 'This payment link has expired. Please request a new one.' : 'Payment link not found.',
  });

export const createDeceasedPaymentLink = async (req: TenantRequest, res: Response): Promise<Response> => {
  try {
    const context = await tenantContext(req, true);
    if (!context) return res.status(404).json({ success: false, message: 'Tenant database could not be resolved' });

    const deceasedId = String(req.params.deceased_id || '').trim();
    if (!deceasedId) return res.status(400).json({ success: false, message: 'Deceased ID is required' });
    const deceased = await findDeceased(context.dbName, deceasedId);
    if (!deceased) return res.status(404).json({ success: false, message: 'Deceased record not found' });
    const totals = await getKesTotals(context.dbName, deceasedId);
    if (totals.balance < 1) {
      return res.status(409).json({ success: false, message: 'This account has no outstanding whole-KES balance' });
    }

    const token = randomBytes(32).toString('base64url');
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + LINK_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
    await safeTenantExecute(
      context.dbName,
      `UPDATE deceased_payment_links
          SET revoked_at = ?
        WHERE deceased_id = ? AND revoked_at IS NULL`,
      [createdAt, deceasedId],
    );
    await safeTenantExecute(
      context.dbName,
      `INSERT INTO deceased_payment_links (deceased_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?)`,
      [deceasedId, tokenHash(token), expiresAt, createdAt],
    );

    return res.status(201).json({
      success: true,
      data: { token, expiresAt: expiresAt.toISOString() },
    });
  } catch (error: any) {
    console.error('[DECEASED] Failed to create payment link:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Could not create the payment link' });
  }
};

export const getPublicDeceasedPayment = async (req: TenantRequest, res: Response): Promise<Response> => {
  try {
    const context = await tenantContext(req);
    if (!context) return res.status(404).json({ success: false, message: 'Payment page is unavailable' });

    const link = await activeLinkForToken(context.dbName, String(req.params.token || ''));
    if (!link) return invalidLink(res);
    if ('expired' in link) return invalidLink(res, true);

    const deceased = await findDeceased(context.dbName, String(link.deceased_id));
    if (!deceased) return invalidLink(res);
    const totals = await getKesTotals(context.dbName, String(link.deceased_id));

    return res.json({
      success: true,
      data: {
        deceasedName: deceased.full_name || 'Deceased record',
        admissionNumber: deceased.admission_number || '',
        admissionDate: deceased.date_admitted || deceased.created_at || '',
        currency: KES,
        ...totals,
      },
    });
  } catch (error: any) {
    console.error('[DECEASED] Failed to load public payment page:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Could not load payment details' });
  }
};

export const requestPublicDeceasedPayment = async (req: TenantRequest, res: Response): Promise<Response> => {
  try {
    const context = await tenantContext(req);
    if (!context) return res.status(404).json({ success: false, message: 'Payment page is unavailable' });

    const link = await activeLinkForToken(context.dbName, String(req.params.token || ''));
    if (!link) return invalidLink(res);
    if ('expired' in link) return invalidLink(res, true);

    const deceasedId = String(link.deceased_id);
    const deceased = await findDeceased(context.dbName, deceasedId);
    if (!deceased) return invalidLink(res);

    const phone = String(req.body?.phoneNumber || '').replace(/[^\d+]/g, '');
    const payerName = String(req.body?.payerName || '').trim().slice(0, 100);
    const amount = Number(req.body?.amount);
    const phoneDigits = phone.startsWith('+') ? phone.slice(1) : phone;
    if (!payerName) return res.status(400).json({ success: false, message: 'Payer name is required' });
    if (!/^(?:254|0)[17]\d{8}$/.test(phoneDigits)) {
      return res.status(400).json({ success: false, message: 'Enter a valid Kenyan M-Pesa phone number' });
    }
    if (!Number.isSafeInteger(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Enter a whole-number amount of at least KES 1' });
    }

    const totals = await getKesTotals(context.dbName, deceasedId);
    if (totals.balance < 1) {
      return res.status(409).json({ success: false, message: 'This account has no outstanding KES balance' });
    }
    if (amount > totals.balance) {
      return res.status(400).json({
        success: false,
        message: `Amount cannot exceed the current balance of KES ${Math.floor(totals.balance).toLocaleString('en-KE')}`,
      });
    }

    const mpesaResponse = await initiateStkPush(
      context.tenantSlug,
      deceasedId,
      deceased,
      amount,
      phoneDigits.startsWith('0') ? `254${phoneDigits.slice(1)}` : phoneDigits,
      payerName,
    );
    return res.status(200).json(mpesaResponse.data || {});
  } catch (error: any) {
    return mpesaFailure(res, error);
  }
};

export const requestStaffDeceasedPayment = async (req: TenantRequest, res: Response): Promise<Response> => {
  try {
    const context = await tenantContext(req);
    if (!context) return res.status(404).json({ success: false, message: 'Tenant database could not be resolved' });

    const deceasedId = String(req.params.deceased_id || '').trim();
    const deceased = deceasedId ? await findDeceased(context.dbName, deceasedId) : null;
    if (!deceased) return res.status(404).json({ success: false, message: 'Deceased record not found' });

    const phone = String(req.body?.phoneNumber || '').replace(/[^\d+]/g, '');
    const payerName = String(req.body?.payerName || '').trim().slice(0, 100);
    const amount = Number(req.body?.amount);
    const phoneDigits = phone.startsWith('+') ? phone.slice(1) : phone;
    if (!payerName) return res.status(400).json({ success: false, message: 'Payer name is required' });
    if (!/^(?:254|0)[17]\d{8}$/.test(phoneDigits)) {
      return res.status(400).json({ success: false, message: 'Enter a valid Kenyan M-Pesa phone number' });
    }
    if (!Number.isSafeInteger(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Enter a whole-number amount of at least KES 1' });
    }

    const totals = await getKesTotals(context.dbName, deceasedId);
    if (totals.balance < 1) {
      return res.status(409).json({ success: false, message: 'This account has no outstanding KES balance' });
    }
    if (amount > totals.balance) {
      return res.status(400).json({
        success: false,
        message: `Amount cannot exceed the current balance of KES ${Math.floor(totals.balance).toLocaleString('en-KE')}`,
      });
    }

    const mpesaResponse = await initiateStkPush(
      context.tenantSlug,
      deceasedId,
      deceased,
      amount,
      phoneDigits.startsWith('0') ? `254${phoneDigits.slice(1)}` : phoneDigits,
      payerName,
    );
    return res.status(200).json(mpesaResponse.data || {});
  } catch (error: any) {
    return mpesaFailure(res, error);
  }
};