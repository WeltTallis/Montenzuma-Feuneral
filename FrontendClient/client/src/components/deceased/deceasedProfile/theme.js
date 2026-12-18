// Shared theme for deceased management components
import { parseDate } from '../../../utils/dates/parseDates';

export const C = {
  // ── Core neutrals ─────────────────────────────
  black: '#111827',      // Darker, solid black
  dark: '#1a1a1a',
  mid: '#4b5563',
  gray: '#6b7280',
  lightGray: '#9ca3af',
  border: '#c8c8c8',
  borderLight: '#e5e7eb',
  bgField: '#f7f7f5',
  bgSection: '#fafaf9',
  bgApp: '#ececec',

  // ── Status colors ─────────────────────────────
  success: '#10b981',
  successBg: '#ecfdf5',
  successBgTranslucent: 'rgba(16, 185, 129, 0.08)',
  warning: '#f59e0b',
  warningBg: '#fef3c7',
  warningBgTranslucent: 'rgba(251, 191, 36, 0.08)',
  danger: '#ef4444',
  dangerBg: '#fef2f2',
  info: '#00296B',
  infoBg: '#dbeafe',
  brown: '#8b5e3c',
  activeBg: 'rgba(251, 191, 36, 0.08)',
  pendingBg: '#f9fafb',
};

/**
 * Every timestamp the backend hands us is KENYA wall time (Africa/Nairobi,
 * UTC+3, no DST) — see the header of utils/dates/parseDates.js and
 * bodyRelease.controller.ts, which writes `created_at` via kenyaNow().
 *
 * parseDate() rebuilds those naive "YYYY-MM-DD HH:mm:ss" strings as local
 * components, so the renderer MUST pin the same zone. Without `timeZone`,
 * toLocale*String falls back to the BROWSER's zone: a device set to UTC rendered
 * a 13:24 EAT handover as "10:24 AM" — three hours early. This is why the
 * release timeline looked wrong while the intake form (which only ever shows a
 * calendar date) looked right: a date is stable across zones, a time is not.
 */
const TZ = 'Africa/Nairobi';

export const formatDate = (dt) => {
  if (!dt) return '—';
  const parsed = parseDate(dt);
  if (!parsed) return '—';
  return parsed.toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' });
};

// Exact date AND time, e.g. "Sep 15, 2026, 2:45 PM"
export const formatDateTime = (dt) => {
  if (!dt) return '—';
  const parsed = parseDate(dt);
  if (!parsed) return '—';
  const date = parsed.toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' });
  const time = parsed.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
  return `${date}, ${time}`;
};

// 24h "HH:MM" / "HH:MM:SS" / datetime string → "h:mm AM/PM"
export const formatTime12 = (t) => {
  if (!t) return '—';
  const s = String(t).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (m) {
    let h = Number(m[1]);
    const min = m[2];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${min} ${ampm}`;
  }
  const parsed = parseDate(s);
  if (parsed) {
    return parsed.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
  }
  return s;
};

export const getInitials = (name) => {
  if (!name) return 'NA';
  return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
};

export const withDateTime = (date, time, useProvidedTime = false) => {
  if (!date || !time) return date;
  const value = date instanceof Date ? date.toISOString() : String(date).trim();
  if (useProvidedTime) return `${value.slice(0, 10)} ${time}`;
  return /^\d{4}-\d{1,2}-\d{1,2}$/.test(value) ? `${value} ${time}` : date;
};

export const getDaysInMorgue = (admittedDate, untilDate) => {
  if (!admittedDate) return 0;
  const parsed = parseDate(admittedDate);
  if (!parsed) return 0;
  const end = untilDate ? parseDate(untilDate) : new Date();
  if (!end) return 0;
  // Daily billing increments only after each complete 24-hour stay.
  return Math.max(0, Math.floor((end.getTime() - parsed.getTime()) / (24 * 60 * 60 * 1000)));
};

/**
 * Elapsed hours in care — the billing unit when a charge record is configured
 * as "per hour" instead of "per day".
 */
export const getHoursInMorgue = (admittedDate, untilDate) => {
  if (!admittedDate) return 0;
  const parsed = parseDate(admittedDate);
  if (!parsed) return 0;
  const end = untilDate ? parseDate(untilDate) : new Date();
  if (!end) return 0;
  const HOUR_MS = 1000 * 60 * 60;
  const elapsed = end.getTime() - parsed.getTime();
  if (elapsed <= 0) return 0;
  return elapsed / HOUR_MS;
};

export const formatCareDuration = (days, hours) => {
  if (days > 0) return `${days} day${days === 1 ? '' : 's'}`;
  if (hours < 1) {
    const minutes = Math.floor(hours * 60);
    return `${minutes} min${minutes === 1 ? '' : 's'}`;
  }
  const wholeHours = Math.min(23, Math.floor(hours));
  return `${wholeHours} hr${wholeHours === 1 ? '' : 's'}`;
};

export const getCareChargeSummary = (deceased, bodyStatus) => {
  const releaseData = deceased?.releaseData || null;
  const admittedAt = withDateTime(
    deceased?.date_admitted || deceased?.created_at,
    deceased?.time_received || deceased?.admission_time
  );
  const releaseStates = [
    'released', 'transferred', 'transfer', 'buried', 'dispatched',
    'completed', 'complete', 'ready for collection', 'collected',
  ];
  const isBodyReleased = Boolean(releaseData?.release_id) || [
    bodyStatus,
    deceased?.body_status,
    deceased?.admission_status,
    deceased?.release_status,
  ]
    .filter(Boolean)
    .map((status) => String(status).trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' '))
    .some((status) => releaseStates.some((state) => status === state || status.includes(state)));
  const removalDate = releaseData?.date_of_removal || releaseData?.release_date;
  const removalTime = releaseData?.time_of_removal || releaseData?.release_time;
  const releaseDate = isBodyReleased
    ? removalDate && removalTime
      ? withDateTime(removalDate, removalTime, true)
      : removalDate || releaseData?.created_at || deceased?.dispatch_date
    : null;
  const daysInCare = getDaysInMorgue(admittedAt, releaseDate);
  const hoursInCare = getHoursInMorgue(admittedAt, releaseDate);
  const chargeType = String(deceased?.charges?.charge_type || deceased?.charges?.chargeType || 'daily').toLowerCase() === 'hourly'
    ? 'hourly'
    : 'daily';
  const isHourly = chargeType === 'hourly';
  const dailyRate = Number(deceased?.charges?.per_day ?? deceased?.charges?.dailyRate ?? deceased?.charges?.storage_rate ?? 0) || 0;
  const hourlyRate = Number(deceased?.charges?.per_hour ?? deceased?.charges?.hourlyRate ?? 0) || 0;
  const activeRate = isHourly ? (hourlyRate || dailyRate) : (dailyRate || hourlyRate);
  const billingUnits = isHourly ? hoursInCare : daysInCare;

  return {
    admittedAt,
    releaseDate,
    daysInCare,
    hoursInCare,
    chargeType,
    isHourly,
    dailyRate,
    hourlyRate,
    activeRate,
    billingUnits,
    currency: deceased?.charges?.currency || 'KES',
    total: billingUnits * activeRate,
  };
};
