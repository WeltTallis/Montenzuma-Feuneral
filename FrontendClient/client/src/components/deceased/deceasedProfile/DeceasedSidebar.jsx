import React from 'react';
import styled, { css, keyframes } from 'styled-components';
import { QRCodeSVG } from 'qrcode.react';
import {
  C, getInitials, formatDate, getDaysInMorgue, getHoursInMorgue,
  formatCareDuration, withDateTime,
} from './theme';
import { getTenantSlug } from '../../../utils/globalAuth';

/* ─── Pulse animation for active timeline dots ─── */
const pulse = keyframes`
  0%   { box-shadow: 0 0 0 4px white, 0 0 0 0 rgba(245, 158, 11, 0.5); }
  70%  { box-shadow: 0 0 0 4px white, 0 0 0 8px rgba(245, 158, 11, 0); }
  100% { box-shadow: 0 0 0 4px white, 0 0 0 0 rgba(245, 158, 11, 0); }
`;

/* ─── Sidebar Card ─── */
const SidebarCard = styled.div`
  background: white;
  border: 1px solid ${C.borderLight};
  border-radius: 12px;
  padding: 28px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  position: sticky;
  top: 24px;
  width: 100%;
  max-width: 480px;

  @media (max-width: 900px) {
    position: static;
    max-width: 100%;
  }
`;

/* ─── Header ─── */
const SidebarHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
  border-bottom: 1px solid ${C.borderLight};
  padding-bottom: 20px;
`;

const AvatarLg = styled.div`
  width: 64px; height: 64px;
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 26px;
  flex-shrink: 0;
  font-family: 'Merriweather', serif;
  background: ${p => p.$female ? C.brown : C.black};
`;

const SidebarName = styled.div`
  font-family: 'Julius Sans One', serif;
  font-size: 20px;
  font-weight: 400;
  color: ${C.black};
`;

const SidebarMeta = styled.div`
  font-size: 13px;
  color: ${C.gray};
  margin-top: 4px;
`;

const AdmissionBadge = styled.div`
  display: inline-block;
  margin-top: 8px;
  font-size: 12px;
  font-weight: 700;
  color: ${C.info};
  background: ${C.infoBg};
  padding: 4px 10px;
  border-radius: 4px;
  letter-spacing: 0.03em;
`;

const ChargeRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px dashed ${C.borderLight};
  font-size: 14px;
  color: ${C.mid};
  &:last-of-type { border-bottom: none; }
  strong { color: ${p => (p.$highlight ? C.danger : C.black)}; font-weight: 700; }
`;
// Rendered as a <p> (not a <div>) so the ChargeRow `&:last-of-type` rule above
// keeps targeting the last charge row instead of latching onto this note.
const ChargeNote = styled.p`
  margin: 10px 0 0;
  padding: 9px 11px;
  font-size: 12px;
  line-height: 1.45;
  color: ${C.mid};
  background: ${C.bgSection};
  border: 1px solid ${C.borderLight};
  border-radius: 6px;
  strong { color: ${C.black}; font-weight: 700; }
`;
const SidebarSection = styled.div`
  margin-bottom: 28px;
  h3 {
    font-size: 14px;
    font-weight: 700;
    text-transform: uppercase;
    color: ${C.black};
    margin-bottom: 16px;
    letter-spacing: 0.05em;
  }
`;

const NotifItem = styled.div`
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid ${C.borderLight};
  &:last-of-type { border-bottom: none; }
`;

const NotifIcon = styled.div`
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: bold;
  background: ${p => p.$warning ? C.warningBg : C.infoBg};
  color: ${p => p.$warning ? C.warning : C.info};
`;

const NotifText = styled.div`
  font-size: 13px;
  color: ${C.mid};
  line-height: 1.4;
`;

const NotifTime = styled.div`
  font-size: 11px;
  color: ${C.lightGray};
  margin-top: 2px;
`;

/* ─── Horizontal mortuary progress stepper ─── */
const TimelineContainer = styled.div`
  position: relative;
  margin-top: 8px;
  display: flex;
  gap: 0;
  padding: 8px 0 4px;

  &::before {
    content: '';
    position: absolute;
    left: 8%;
    right: 8%;
    top: 25px;
    height: 2px;
    background: ${C.borderLight};
    border-radius: 2px;
  }

  @media (max-width: 560px) {
    overflow-x: auto;
    padding-bottom: 10px;
  }
`;

const TimelineItemRow = styled.div`
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  padding: 0 2px;
  text-align: center;
  z-index: 1;

  @media (max-width: 560px) {
    flex: 0 0 92px;
  }
`;

const TimelineDot = styled.div`
  position: relative;
  margin: 0 auto 10px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: white;
  border: 5px solid #d1d5db;
  z-index: 2;
  box-shadow: 0 0 0 4px white;
  transition: all 0.2s ease;

  ${({ $completed }) => $completed && `
    background: ${C.success};
    border-color: ${C.success};
    box-shadow: 0 0 0 4px white, 0 0 8px rgba(16, 185, 129, 0.4);
  `}

  ${({ $active }) => $active && css`
    background: ${C.warning};
    border-color: ${C.warning};
    box-shadow: 0 0 0 4px white, 0 0 8px rgba(245, 158, 11, 0.6);
    animation: ${pulse} 2s infinite;
  `}
`;

const TimelineContent = styled.div`
  background: #fff;
  padding: 0;
`;

const TimelineText = styled.div`
  font-size: 10px;
  font-weight: 600;
  color: ${C.gray};
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  ${({ $completed }) => $completed && `color: ${C.success};`}
  ${({ $active }) => $active && `color: ${C.warning};`}
  ${({ $hl }) => $hl && `
    color: #5F0F40;
    font-weight: 800;
  `}
`;

const TimelineTime = styled.div`
  font-size: 9px;
  color: ${C.lightGray};
  font-weight: 500;
  margin-top: 4px;
  white-space: nowrap;

  ${({ $completed }) => $completed && `color: ${C.success}; opacity: 0.8;`}
    ${({ $active }) => $active && `color: ${C.warning}; opacity: 0.9;`}
    ${({ $hl }) => $hl && `color: #5F0F40; font-weight: 800; opacity: 1;`}
`;

/* ─── QR Code Section ─── */
const QrSection = styled.div`
  margin-top: 28px;
  border-top: 1px solid ${C.borderLight};
  padding-top: 24px;
`;

const QrContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${C.pendingBg};
  padding: 20px;
  border-radius: 8px;
  border: 1px dashed ${C.borderLight};
`;

const QrImageBox = styled.div`
  width: 160px;
  box-sizing: border-box;
  background: white;
  padding: 8px;
  border-radius: 6px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
`;

const QrId = styled.div`
  max-width: 100%;
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: monospace;
  font-size: 10px;
  font-weight: 700;
  text-align: center;
  color: ${C.info};
`;

const StorageBadge = styled.strong`
  display: inline-block;
  padding: 4px 10px;
  border-radius: 4px;
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: white !important;
  background-color: ${p => (p.$released ? C.success : C.warning)} !important;
  box-shadow: ${p => p.$released ? '0 0 8px rgba(16, 185, 129, 0.4)' : '0 0 8px rgba(245, 158, 11, 0.4)'} !important;
`;

const BookingHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  h3 { margin: 0 0 16px; }
`;

const BookingBackButton = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: ${C.info};
  font: inherit;
  font-size: 12px;
  cursor: pointer;
`;

const BookingRow = styled.button`
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px dashed ${C.borderLight};
  background: transparent;
  color: ${C.mid};
  font: inherit;
  text-align: left;
  cursor: ${p => p.$disabled ? 'default' : 'pointer'};
  &:disabled { opacity: 0.75; }
  &:last-of-type { border-bottom: none; }
  &:not(:disabled):hover { background: ${C.bgSection}; }
  &:focus-visible { outline: 2px solid ${C.info}; outline-offset: 2px; }
`;

const BookingMark = styled.span`
  display: inline-flex;
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: ${p => p.$state === 'present' ? C.successBg : p.$state === 'missing' ? C.dangerBg : C.bgSection};
  color: ${p => p.$state === 'present' ? C.success : p.$state === 'missing' ? C.danger : C.gray};
  font-weight: 700;
`;

const BookingCopy = styled.span`
  min-width: 0;
  flex: 1;
  strong { display: block; color: ${C.black}; font-size: 13px; }
  small { display: block; margin-top: 2px; color: ${C.gray}; font-size: 11px; line-height: 1.35; }
`;

const BookingDetails = styled.div`
  margin-top: 10px;
  padding: 12px;
  border: 1px solid ${C.borderLight};
  border-radius: 8px;
  background: ${C.bgSection};
`;

const BookingDetailCard = styled.div`
  & + & { margin-top: 14px; padding-top: 12px; border-top: 1px solid ${C.borderLight}; }
  h4 { margin: 0 0 8px; color: ${C.black}; font-size: 13px; }
`;

const BookingDetailRow = styled.div`
  display: grid;
  grid-template-columns: minmax(72px, .75fr) 1.25fr;
  gap: 8px;
  padding: 6px 0;
  border-top: 1px solid ${C.borderLight};
  font-size: 11px;
  line-height: 1.4;
  &:first-of-type { border-top: 0; }
  span { color: ${C.gray}; }
  strong { min-width: 0; overflow-wrap: anywhere; color: ${C.mid}; font-weight: 600; white-space: pre-wrap; }
`;

const BOOKING_SERVICES = [
  { key: 'flowers', label: 'Flowers' },
  { key: 'chapel', label: 'Chapel' },
  { key: 'coffin', label: 'Coffin' },
];

const bookingText = (value) => {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return '';
};

const bookingDate = (value) => {
  const formatted = formatDate(value);
  return formatted === '—' ? '' : formatted;
};

const flowerBookingItems = (booking) => {
  let arrangements = booking.arrangements;
  if (typeof arrangements === 'string') {
    try {
      arrangements = JSON.parse(arrangements);
    } catch {
      return arrangements;
    }
  }
  if (!Array.isArray(arrangements)) return '';
  return arrangements.map((item) => {
    if (typeof item === 'string') return item;
    const name = item?.name || item?.title || '';
    const quantity = Number(item?.quantity) || 1;
    const colors = Array.isArray(item?.colors) ? item.colors.join(', ') : '';
    return `${name}${quantity > 1 ? ` ×${quantity}` : ''}${colors ? ` · ${colors}` : ''}`;
  }).filter(Boolean).join('\n');
};

const bookingDetails = (service, booking) => {
  if (service === 'chapel') {
    return [
      ['Session', booking.session_title],
      ['Date', bookingDate(booking.booking_date)],
      ['Time', [booking.start_time, booking.end_time].filter(Boolean).map(value => String(value).slice(0, 5)).join(' – ')],
      ['Chapel', booking.chapel_name || booking.location],
      ['Next of kin', booking.next_of_kin_name],
      ['Relationship', booking.next_of_kin_relationship],
      ['Phone', booking.next_of_kin_phone],
      ['Email', booking.next_of_kin_email],
      ['Extension', booking.extension_enabled === true || Number(booking.extension_enabled) === 1 ? '2 hours' : 'No'],
      ['Status', booking.status],
      ['Notes', booking.notes],
    ];
  }
  if (service === 'coffin') {
    return [
      ['Coffin', booking.coffin_name || booking.name],
      ['Color', booking.color],
      ['Size', booking.size],
      ['Price', booking.price == null ? '' : `KES ${Number(booking.price).toLocaleString()}`],
      ['RFID', booking.rfid],
      ['Assigned', bookingDate(booking.assigned_date || booking.assignment_date)],
      ['Status', booking.status],
    ];
  }
  return [
    ['Arrangement', booking.flower_type || booking.arrangement_name],
    ['Items', flowerBookingItems(booking)],
    ['Quantity', booking.quantity],
    ['Color', [booking.primary_color, booking.accent_color].filter(Boolean).join(' · ')],
    ['Service date', bookingDate(booking.funeral_date || booking.date)],
    ['Service time', booking.service_time || (typeof booking.notes === 'string' ? booking.notes.match(/\[SERVICE-TIME:([^\]]+)\]/)?.[1] : '')],
    ['Family contact', booking.customer || booking.booked_by],
    ['Phone', booking.customer_phone || booking.phone],
    ['Branch', booking.branch],
    ['Dedication', booking.ribbon_message],
    ['Status', booking.status],
    ['Notes', booking.special_instructions || booking.notes],
  ];
};

const bookingTitle = (service, booking) => {
  if (service === 'chapel') return booking.session_title || booking.chapel_name || 'Chapel booking';
  if (service === 'coffin') return booking.coffin_name || booking.name || 'Coffin assignment';
  return booking.flower_type || booking.arrangement_name || 'Flower booking';
};

const DeceasedSidebar = ({ deceased, postmortem, bodyStatus, age, bookings, onBookingAction }) => {
  const [selectedBookingService, setSelectedBookingService] = React.useState(null);
  const [, setClockTick] = React.useState(0);
  React.useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  React.useEffect(() => {
    setSelectedBookingService(null);
  }, [deceased?.deceased_id, deceased?.deceasedId, deceased?.id]);

  const name = deceased?.full_name || deceased?.name || 'Unknown';
  const sex = deceased?.sex || deceased?.gender || '';
  const isFemale = sex.toLowerCase() === 'female';
  const documentCount = Array.isArray(deceased?.documents) ? deceased.documents.length : 0;
  const releaseData = deceased?.releaseData || null;
  const admittedAt = withDateTime(
    deceased?.date_admitted || deceased?.created_at,
    deceased?.time_received || deceased?.admission_time
  );

  const RELEASE_STATES = [
    'released', 'transferred', 'transfer', 'buried', 'dispatched',
    'completed', 'complete', 'ready for collection', 'collected',
  ];
  const isBodyReleased = Boolean(releaseData?.release_id) || [bodyStatus, deceased?.body_status, deceased?.admission_status, deceased?.release_status]
    .filter(Boolean)
    .map((status) => String(status).trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' '))
    .some((status) => RELEASE_STATES.some((state) => status === state || status.includes(state)));
  const removalDate = releaseData?.date_of_removal || releaseData?.release_date;
  const removalTime = releaseData?.time_of_removal || releaseData?.release_time;
  const releaseDate = isBodyReleased
    ? removalDate && removalTime
      ? withDateTime(removalDate, removalTime, true)
      : removalDate || releaseData?.created_at || deceased?.dispatch_date
    : null;
  const daysInCare = getDaysInMorgue(admittedAt, releaseDate);
  const hoursInCare = getHoursInMorgue(admittedAt, releaseDate);

  // ── Charge basis: a record bills EITHER per day OR per hour ────────────────
  // This block used to read `per_day` unconditionally and always multiply it by
  // days-in-care, so a record configured as "per hour" kept displaying (and
  // totalling) the daily rate — which is exactly why setting an hourly charge
  // looked like it did nothing. Both rates now come back from the API and the
  // configured `charge_type` decides which one is active.
  const chargeType = String(deceased?.charges?.charge_type || deceased?.charges?.chargeType || 'daily').toLowerCase() === 'hourly'
    ? 'hourly'
    : 'daily';
  const isHourly = chargeType === 'hourly';
  const dailyRate = Number(deceased?.charges?.per_day ?? deceased?.charges?.dailyRate ?? deceased?.charges?.storage_rate ?? 0) || 0;
  const hourlyRate = Number(deceased?.charges?.per_hour ?? deceased?.charges?.hourlyRate ?? 0) || 0;

  // Fall back to the other basis only when the active one was never set, so a
  // half-filled configuration still shows a number rather than "Not set".
  const activeRate = isHourly
    ? (hourlyRate || dailyRate)
    : (dailyRate || hourlyRate);
  const billingUnits = isHourly ? hoursInCare : daysInCare;
  const unitLabel = isHourly ? 'hour' : 'day';

  // Provenance — the backend resolves a deceased-specific row first and only
  // falls back to the home default when the record has none of its own. These
  // flags MUST survive every client-side merge of the charges payload or the
  // label below lies and reports "Deceased-specific" for an inherited rate.
  const usesHomeDefault = deceased?.charges?.source === 'home_default' || deceased?.charges?.is_default === true;
  const chargeSource = usesHomeDefault ? 'Home default' : 'Deceased-specific';

  // The configured currency, never a hard-coded "KES" — a USD record used to be
  // displayed with a shilling prefix while the summary maths stayed unchanged.
  const chargeCurrency = deceased?.charges?.currency || 'KES';

  const estimatedCareTotal = billingUnits * activeRate;
  const fmtMoney = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

  // ── Correct deceased ID & admission number ───────────────────────────
  // The deceased is looked up by ID, so we always resolve the canonical
  // deceased_id (falls back to the numeric id) and admission_number.
  const deceasedId = deceased?.deceased_id || deceased?.id || deceased?.deceasedId;
  const admissionNo = deceased?.admission_number || deceased?.admission_no;

  // ── Storage vs released state ────────────────────────────────────────
  // The register stores more states than "In Morgue"/"Released" (Postmortem
  // Requested, Postmortem Done, Transferred, Buried, …). Deriving the badge
  // from the release vocabulary keeps the two sides consistent: a body under
  // examination used to be labelled "Released" while still in the morgue.
  const tenantSlug = getTenantSlug();
  const profileUrl = typeof window !== 'undefined' && tenantSlug && deceasedId
    ? `${window.location.origin}/${encodeURIComponent(tenantSlug)}/deceased?id=${encodeURIComponent(deceasedId)}`
    : '';
  const selectedBooking = BOOKING_SERVICES.find(service => service.key === selectedBookingService);
  const selectedBookings = selectedBooking ? bookings?.[selectedBooking.key]?.bookings || [] : [];

  // ─── QR code encodes the profile URL keyed by the deceased ID ──────
  // Scanning the QR tag attached to the body opens this deceased's
  // profile page, looked up by ID via the ?id= query parameter.
  return (
    <SidebarCard>
      <SidebarHeader>
        <AvatarLg $female={isFemale}>{getInitials(name)}</AvatarLg>
        <div>
          <SidebarName>{name}</SidebarName>
          <SidebarMeta>{sex ? `${sex}, ` : ''}{age ? `${age} Years` : ''}</SidebarMeta>
          <AdmissionBadge>Admission: {admissionNo || '—'}</AdmissionBadge>
        </div>
      </SidebarHeader>

      <SidebarSection>
        <h3>Documents & Storage</h3>
        <ChargeRow>
          <span>Documents Uploaded</span>
          <strong>{documentCount} file{documentCount !== 1 ? 's' : ''}</strong>
        </ChargeRow>
        <ChargeRow>
          <span>Body Storage Status</span>
          <StorageBadge $released={isBodyReleased}>
            {isBodyReleased ? '✓ Released' : 'In Storage'}
          </StorageBadge>
        </ChargeRow>
      </SidebarSection>

      <SidebarSection>
        <BookingHeader>
          <h3>{selectedBooking ? `${selectedBooking.label} bookings` : 'Bookings'}</h3>
          {selectedBooking && (
            <BookingBackButton type="button" onClick={() => setSelectedBookingService(null)}>
              ← Back
            </BookingBackButton>
          )}
        </BookingHeader>
        {!selectedBooking ? BOOKING_SERVICES.map(service => {
          const bookingState = bookings?.[service.key] || { status: 'loading', bookings: [] };
          const count = bookingState.bookings?.length || 0;
          const state = bookingState.status === 'loading' || bookingState.status === 'error'
            ? 'unknown'
            : count ? 'present' : 'missing';
          const statusText = bookingState.status === 'loading'
            ? 'Checking bookings…'
            : bookingState.status === 'error'
              ? 'Could not load booking status'
              : count
                ? `${count} booking${count === 1 ? '' : 's'} · click to view`
                : 'No booking · click to book';
          return (
            <BookingRow
              key={service.key}
              type="button"
              $disabled={state === 'unknown'}
              disabled={state === 'unknown'}
              onClick={() => {
                if (state === 'present') setSelectedBookingService(service.key);
                else if (state === 'missing') onBookingAction?.(service.key);
              }}
            >
              <BookingMark $state={state} aria-hidden="true">
                {state === 'present' ? '✓' : state === 'missing' ? '×' : '…'}
              </BookingMark>
              <BookingCopy>
                <strong>{service.label}</strong>
                <small>{statusText}</small>
              </BookingCopy>
            </BookingRow>
          );
        }) : (
          <>
            {selectedBookings.map((booking, index) => {
              const details = bookingDetails(selectedBooking.key, booking)
                .filter(([, value]) => bookingText(value));
              return (
                <BookingDetails key={booking.id || booking.booking_id || index}>
                  <BookingDetailCard>
                    <h4>{bookingTitle(selectedBooking.key, booking)}</h4>
                    {details.length ? details.map(([label, value]) => (
                      <BookingDetailRow key={label}>
                        <span>{label}</span>
                        <strong>{bookingText(value)}</strong>
                      </BookingDetailRow>
                    )) : <small>No additional details have been recorded.</small>}
                  </BookingDetailCard>
                </BookingDetails>
              );
            })}
            <BookingBackButton type="button" onClick={() => onBookingAction?.(selectedBooking.key)}>
              + Add another {selectedBooking.label.toLowerCase()} booking
            </BookingBackButton>
          </>
        )}
      </SidebarSection>

      <SidebarSection>
        <h3>Care Charges</h3>
        <ChargeRow>
          <span>Basis</span>
          <strong>{isHourly ? 'Per hour' : 'Per day'}</strong>
        </ChargeRow>
        <ChargeRow>
          <span>{isHourly || daysInCare === 0 ? 'Hours in care' : 'Days in care'}</span>
          <strong>
            {isHourly
              ? `${fmtMoney(hoursInCare)} hour${hoursInCare === 1 ? '' : 's'}`
              : admittedAt ? formatCareDuration(daysInCare, hoursInCare) : '—'}
          </strong>
        </ChargeRow>
        <ChargeRow>
          <span>{isHourly ? 'Hourly rate' : 'Daily rate'}</span>
          <strong>{activeRate ? `${chargeCurrency} ${fmtMoney(activeRate)} / ${unitLabel}` : 'Not set'}</strong>
        </ChargeRow>
        {/* Provenance: shown only when a rate is actually in play. Labelling an
            unconfigured record "Deceased-specific" was misleading, and labelling
            an inherited one the same way was plain wrong. */}
        <ChargeRow>
          <span>Rate source</span>
          <strong>{activeRate ? chargeSource : 'Not configured'}</strong>
        </ChargeRow>
        <ChargeRow $highlight>
          <span>Estimated care total</span>
          <strong>{`${chargeCurrency} ${fmtMoney(estimatedCareTotal)}`}</strong>
        </ChargeRow>
        {usesHomeDefault && (
          <ChargeNote>
            Billing from your <strong>home default</strong> rate. Open <strong>Charge Settings</strong> to
            set a rate for this deceased only — the home default is changed in Settings → Care Charges.
          </ChargeNote>
        )}
      </SidebarSection>

      <SidebarSection>
        <h3>Notifications</h3>
        <NotifItem>
          <NotifIcon $info>i</NotifIcon>
          <div>
            <NotifText>Record status: {isBodyReleased ? 'Released' : bodyStatus}</NotifText>
            <NotifTime>Updated {formatDate(deceased?.updated_at)}</NotifTime>
          </div>
        </NotifItem>
      </SidebarSection>

      <SidebarSection>
        <h3>Mortuary Progress</h3>
        <TimelineContainer>
        <TimelineItemRow $completed={true}>
          <TimelineDot $completed={true} />
          <TimelineContent>
            <TimelineText $completed={true} $hl>Admitted</TimelineText>
            <TimelineTime $completed={true} $hl>{formatDate(deceased?.created_at)}</TimelineTime>
          </TimelineContent>
        </TimelineItemRow>
        <TimelineItemRow $completed={postmortem?.status === 'completed'} $active={postmortem?.status === 'pending' || postmortem?.status === 'in_progress'}>
          <TimelineDot $completed={postmortem?.status === 'completed'} $active={postmortem?.status === 'pending' || postmortem?.status === 'in_progress'} />
          <TimelineContent>
            <TimelineText $completed={postmortem?.status === 'completed'} $active={postmortem?.status === 'pending' || postmortem?.status === 'in_progress'}>
              Postmortem
            </TimelineText>
            <TimelineTime $completed={postmortem?.status === 'completed'} $active={postmortem?.status === 'pending' || postmortem?.status === 'in_progress'}>
              {postmortem?.status === 'completed' ? formatDate(postmortem.completed_at || postmortem.updated_at) :
               postmortem ? 'Pending' : '—'}
            </TimelineTime>
          </TimelineContent>
        </TimelineItemRow>
        <TimelineItemRow $completed={releaseData && releaseData.release_id} $active={!releaseData}>
          <TimelineDot $completed={releaseData && releaseData.release_id} $active={!releaseData} />
          <TimelineContent>
            <TimelineText $completed={releaseData && releaseData.release_id}>Released</TimelineText>
            <TimelineTime $completed={releaseData && releaseData.release_id} $active={!releaseData}>
              {releaseData && releaseData.release_id ? formatDate(releaseData.created_at) : 'Pending'}
            </TimelineTime>
          </TimelineContent>
        </TimelineItemRow>
        </TimelineContainer>
      </SidebarSection>

      <QrSection>
        <h3>Scan</h3>
        <QrContainer>
          <QrImageBox>
            <QRCodeSVG
              value={profileUrl || (deceasedId || 'NO-ID')}
              size={136}
              level="H"
              includeMargin
              bgColor="#ffffff"
              fgColor={C.black}
            />
            <QrId>{deceasedId || '—'}</QrId>
          </QrImageBox>
        </QrContainer>
      </QrSection>

    </SidebarCard>
  );
};

export default DeceasedSidebar;