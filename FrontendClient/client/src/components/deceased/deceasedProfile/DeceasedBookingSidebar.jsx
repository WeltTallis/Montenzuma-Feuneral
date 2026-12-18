import React, { useEffect, useState } from 'react';
import styled from 'styled-components';

const Sidebar = styled.aside`
  position: sticky;
  top: 24px;
  align-self: start;
  width: 100%;
  padding: 22px;
  border: 1px solid #e8e4de;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, .05);
  color: #24211f;
  @media (max-width: 900px) { position: static; }
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid #eeeae5;
`;

const Avatar = styled.div`
  display: grid;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  place-items: center;
  border-radius: 50%;
  background: #3c332d;
  color: #fff;
  font-family: Georgia, serif;
  font-size: 15px;
  font-weight: 700;
`;

const Name = styled.div`
  overflow: hidden;
  color: #292521;
  font-family: Georgia, serif;
  font-size: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Admission = styled.div`
  margin-top: 4px;
  color: #858079;
  font-size: 11px;
`;

const Heading = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  h3 { margin: 0; color: #292521; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
`;

const BackButton = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: #8a1b46;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
`;

const BookingRow = styled.button`
  display: flex;
  width: 100%;
  align-items: center;
  gap: 11px;
  padding: 13px 10px;
  border: 1px solid #eeeae5;
  border-radius: 8px;
  background: #fff;
  color: #292521;
  text-align: left;
  cursor: ${p => p.disabled ? 'default' : 'pointer'};
  transition: background .15s, border-color .15s;
  & + & { margin-top: 9px; }
  &:not(:disabled):hover { border-color: #d7c6bb; background: #fcfaf8; }
  &:focus-visible { outline: 2px solid #8a1b46; outline-offset: 2px; }
`;

const ServiceIcon = styled.span`
  display: grid;
  width: 35px;
  height: 35px;
  flex: 0 0 35px;
  place-items: center;
  border-radius: 8px;
  background: #f5f1eb;
  color: #72594c;
  font-size: 14px;
`;

const ServiceText = styled.span`
  min-width: 0;
  flex: 1;
  strong { display: block; font-size: 13px; font-weight: 700; }
  small { display: block; overflow: hidden; margin-top: 3px; color: #858079; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
`;

const StatusIcon = styled.span`
  display: grid;
  width: 25px;
  height: 25px;
  flex: 0 0 25px;
  place-items: center;
  border-radius: 50%;
  background: ${p => p.$state === 'present' ? '#e5f4ec' : p.$state === 'missing' ? '#fdebec' : '#f0efed'};
  color: ${p => p.$state === 'present' ? '#17834d' : p.$state === 'missing' ? '#c53b44' : '#8a8580'};
  font-size: 12px;
`;

const DetailCard = styled.div`
  margin-top: 10px;
  padding: 14px;
  border: 1px solid #eeeae5;
  border-radius: 8px;
  background: #fff;
  h4 { margin: 0 0 12px; color: #292521; font-size: 13px; }
`;

const DetailRow = styled.div`
  display: grid;
  grid-template-columns: minmax(85px, .75fr) 1.25fr;
  gap: 10px;
  padding: 7px 0;
  border-top: 1px solid #f1efec;
  font-size: 11px;
  line-height: 1.4;
  &:first-of-type { border-top: 0; }
  span { color: #858079; }
  strong { min-width: 0; overflow-wrap: anywhere; color: #39342f; font-weight: 600; white-space: pre-wrap; }
`;

const EmptyDetails = styled.p`
  margin: 12px 0 0;
  color: #858079;
  font-size: 12px;
  line-height: 1.5;
`;

const SERVICES = [
  { key: 'flowers', label: 'Flowers', icon: 'fa-seedling' },
  { key: 'chapel', label: 'Chapel', icon: 'fa-church' },
  { key: 'coffin', label: 'Coffin', icon: 'fa-box' },
];

const textValue = (value) => {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return '';
};

const formatDate = (value) => {
  const raw = textValue(value);
  if (!raw) return '';
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const flowerItems = (booking) => {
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

const serviceDetails = (service, booking) => {
  if (service === 'chapel') {
    return [
      ['Session', booking.session_title],
      ['Date', formatDate(booking.booking_date)],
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
      ['Assigned', formatDate(booking.assigned_date || booking.assignment_date)],
      ['Status', booking.status],
    ];
  }
  return [
    ['Arrangement', booking.flower_type || booking.arrangement_name],
    ['Items', flowerItems(booking)],
    ['Quantity', booking.quantity],
    ['Color', [booking.primary_color, booking.accent_color].filter(Boolean).join(' · ')],
    ['Service date', formatDate(booking.funeral_date || booking.date)],
    ['Service time', booking.service_time || booking.notes?.match(/\[SERVICE-TIME:([^\]]+)\]/)?.[1]],
    ['Family contact', booking.customer || booking.booked_by],
    ['Phone', booking.customer_phone || booking.phone],
    ['Branch', booking.branch],
    ['Dedication', booking.ribbon_message],
    ['Status', booking.status],
    ['Notes', booking.special_instructions || booking.notes],
  ];
};

const serviceTitle = (service, booking) => {
  if (service === 'chapel') return booking.session_title || booking.chapel_name || 'Chapel booking';
  if (service === 'coffin') return booking.coffin_name || booking.name || 'Coffin assignment';
  return booking.flower_type || booking.arrangement_name || 'Flower booking';
};

const DeceasedBookingSidebar = ({ deceased, age, bookings, onBookingAction }) => {
  const [selectedService, setSelectedService] = useState(null);
  useEffect(() => {
    setSelectedService(null);
  }, [deceased?.deceased_id, deceased?.deceasedId, deceased?.id]);
  const summary = bookings || {};
  const name = deceased?.full_name || deceased?.name || 'Unknown';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const admission = deceased?.admission_number || deceased?.admission_no || '—';
  const selected = SERVICES.find(service => service.key === selectedService);
  const records = selected ? summary[selected.key]?.bookings || [] : [];

  const rowStatus = (serviceKey) => {
    const data = summary[serviceKey] || { status: 'loading', bookings: [] };
    if (data.status === 'loading') return { state: 'unknown', label: 'Checking bookings…' };
    if (data.status === 'error') return { state: 'unknown', label: 'Could not load booking status' };
    const count = data.bookings?.length || 0;
    return count
      ? { state: 'present', label: `${count} booking${count === 1 ? '' : 's'} · click to view` }
      : { state: 'missing', label: 'No booking · click to book' };
  };

  return (
    <Sidebar aria-label="Deceased bookings">
      <Header>
        <Avatar aria-hidden="true">{initials || '?'}</Avatar>
        <div style={{ minWidth: 0 }}>
          <Name title={name}>{name}</Name>
          <Admission>
            {age ? `${age} years · ` : ''}Admission: {admission}
          </Admission>
        </div>
      </Header>

      <Heading>
        {selected ? (
          <>
            <BackButton type="button" onClick={() => setSelectedService(null)}>← Bookings</BackButton>
            <h3>{selected.label} details</h3>
          </>
        ) : <h3>Bookings</h3>}
      </Heading>

      {!selected ? SERVICES.map(service => {
        const status = rowStatus(service.key);
        const count = summary[service.key]?.bookings?.length || 0;
        const canOpen = status.state !== 'unknown';
        const handleOpen = () => {
          if (count) setSelectedService(service.key);
          else if (canOpen) onBookingAction?.(service.key);
        };
        return (
          <BookingRow key={service.key} type="button" disabled={!canOpen} onClick={handleOpen}>
            <ServiceIcon><i className={`fas ${service.icon}`} aria-hidden="true"></i></ServiceIcon>
            <ServiceText>
              <strong>{service.label}</strong>
              <small>{status.label}</small>
            </ServiceText>
            <StatusIcon $state={status.state} aria-label={status.state === 'present' ? 'Booking exists' : status.state === 'missing' ? 'No booking' : 'Status unavailable'}>
              {status.state === 'present' ? '✓' : status.state === 'missing' ? '×' : '…'}
            </StatusIcon>
          </BookingRow>
        );
      }) : records.map((booking, index) => {
        const details = serviceDetails(selected.key, booking).filter(([, value]) => textValue(value));
        return (
          <DetailCard key={booking.id || booking.booking_id || index}>
            <h4>{serviceTitle(selected.key, booking)}</h4>
            {details.length ? details.map(([label, value]) => (
              <DetailRow key={label}><span>{label}</span><strong>{textValue(value)}</strong></DetailRow>
            )) : <EmptyDetails>No additional details have been recorded.</EmptyDetails>}
          </DetailCard>
        );
      })}

      {selected && records.length === 0 && <EmptyDetails>No booking details are available.</EmptyDetails>}
      {selected && (
        <button
          type="button"
          onClick={() => onBookingAction?.(selected.key)}
          style={{ marginTop: 14, padding: 0, border: 0, background: 'none', color: '#8a1b46', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
        >
          + Add another {selected.label.toLowerCase()} booking
        </button>
      )}
    </Sidebar>
  );
};

export default DeceasedBookingSidebar;
