import React from 'react';
import styled from 'styled-components';
import { X, Calendar, Send, Users, MessageSquare, MessageCircle } from '../../utils/icons/icons';

const COLORS = {
  ink: '#15171A',
  text: '#15171A',
  textSecondary: '#6B6862',
  muted: '#8A8780',
  white: '#FFFFFF',
  border: '#E3DDD0',
  surface: '#FBFCFD',
  accent: '#3D4F47',
  accentLight: '#EBEFEE',
  successLight: '#EBEFEE',
  successDark: '#3D4F47',
  dangerLight: '#F4E9E5',
  dangerDark: '#7A3B33',
};

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: flex;
  justify-content: flex-end;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(3px);
`;

const Panel = styled.div`
  width: min(1360px, 100vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: ${COLORS.white};
  box-shadow: -24px 0 60px rgba(15, 23, 42, 0.25);
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: .9rem 1.5rem;
  color: ${COLORS.white};
  background: linear-gradient(135deg, #263a33, ${COLORS.accent});
`;

const HeaderTitle = styled.div`
  display: flex;
  align-items: center;
  gap: .65rem;
  min-width: 0;
  h2 { margin: 0; font-size: 1.05rem; font-weight: 800; }
  p { margin: .15rem 0 0; color: rgba(255,255,255,.76); font-size: .76rem; }
`;

const HeaderIcon = styled.div`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 12px;
  background: rgba(255,255,255,.14);
`;

const CloseButton = styled.button`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255,255,255,.22);
  border-radius: 10px;
  color: ${COLORS.white};
  background: rgba(255,255,255,.1);
  cursor: pointer;
  &:hover { background: rgba(255,255,255,.2); }
  &:focus-visible { outline: 3px solid rgba(255,255,255,.5); outline-offset: 2px; }
`;

const Body = styled.main`
  flex: 1;
  overflow: auto;
  padding: 1.25rem 1.5rem;
  background: #f7f8f7;
`;

const Summary = styled.div`
  display: grid;
  grid-template-columns: minmax(260px, .9fr) minmax(220px, .65fr) minmax(220px, 1fr);
  gap: .75rem;
  margin-bottom: .85rem;
  @media (max-width: 880px) { grid-template-columns: 1fr; }
`;

const Card = styled.section`
  min-width: 0;
  padding: .85rem 1rem;
  border: 1px solid ${COLORS.border};
  border-radius: 16px;
  background: ${COLORS.white};
  box-shadow: 0 8px 24px rgba(15,23,42,.05);
`;

const Label = styled.label`
  display: block;
  margin-bottom: .55rem;
  color: ${COLORS.text};
  font-size: .78rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .05em;
`;

const DateInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: .65rem .75rem;
  border: 1px solid ${COLORS.border};
  border-radius: 10px;
  color: ${COLORS.text};
  background: ${COLORS.surface};
  font: inherit;
  &:focus { outline: none; border-color: ${COLORS.accent}; box-shadow: 0 0 0 3px rgba(61,79,71,.12); }
`;

const QuickActions = styled.div`
  display: flex;
  gap: .6rem;
  margin-top: .65rem;
`;

const QuickButton = styled.button`
  flex: 1;
  min-height: 36px;
  border: 1px solid ${props => props.$active ? COLORS.accent : COLORS.border};
  border-radius: 9px;
  color: ${props => props.$active ? COLORS.white : COLORS.textSecondary};
  background: ${props => props.$active ? COLORS.accent : COLORS.white};
  font: inherit;
  font-size: .78rem;
  font-weight: 700;
  cursor: pointer;
  &:hover { border-color: ${COLORS.accent}; color: ${props => props.$active ? COLORS.white : COLORS.accent}; }
`;

const Stat = styled.div`
  display: flex;
  align-items: center;
  gap: .75rem;
  min-height: 48px;
  strong { display: block; color: ${COLORS.ink}; font-size: 1.25rem; line-height: 1; }
  span { display: block; margin-top: .25rem; color: ${COLORS.textSecondary}; font-size: .75rem; }
`;

const StatIcon = styled.div`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 12px;
  color: ${COLORS.accent};
  background: ${COLORS.accentLight};
`;

const Workspace = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(340px, .8fr);
  gap: 1.25rem;
  align-items: stretch;
  @media (max-width: 980px) { grid-template-columns: 1fr; }
`;

const CardHeading = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .75rem;
  margin-bottom: .75rem;
  h3 { margin: 0; color: ${COLORS.ink}; font-size: 1rem; }
  p { margin: 0; color: ${COLORS.textSecondary}; font-size: .78rem; }
`;

const MessageEditor = styled.textarea`
  width: 100%;
  min-height: clamp(430px, 58vh, 700px);
  box-sizing: border-box;
  padding: 1.25rem;
  resize: vertical;
  border: 1px solid ${COLORS.border};
  border-radius: 12px;
  color: ${COLORS.text};
  background: ${COLORS.surface};
  font: 1rem/1.7 ui-monospace, SFMono-Regular, Menlo, monospace;
  &:focus { outline: none; border-color: ${COLORS.accent}; box-shadow: 0 0 0 3px rgba(61,79,71,.12); }
  &:disabled { cursor: not-allowed; opacity: .72; }
`;

const DriverList = styled.div`
  max-height: clamp(430px, 58vh, 700px);
  overflow-y: auto;
  padding: .5rem;
  border: 1px solid ${COLORS.border};
  border-radius: 12px;
  background: ${COLORS.surface};
`;

const DriverOption = styled.label`
  display: flex;
  align-items: flex-start;
  gap: .75rem;
  padding: .9rem .65rem;
  border-bottom: 1px solid ${COLORS.border};
  cursor: pointer;
  &:last-child { border-bottom: 0; }
  &:hover { border-radius: 8px; background: ${COLORS.white}; }
  input { width: 18px; height: 18px; margin-top: 2px; accent-color: ${COLORS.accent}; }
`;

const Helper = styled.p`
  margin: .75rem 0 0;
  color: ${COLORS.textSecondary};
  font-size: .8rem;
  line-height: 1.5;
`;

const Result = styled.div`
  margin-top: 1.25rem;
  padding: .9rem 1rem;
  border-radius: 10px;
  color: ${props => props.$success ? COLORS.successDark : COLORS.dangerDark};
  background: ${props => props.$success ? COLORS.successLight : COLORS.dangerLight};
  font-size: .85rem;
`;

const Footer = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: .75rem;
  padding: 1.15rem 2.25rem;
  border-top: 1px solid ${COLORS.border};
  background: ${COLORS.white};
`;

const FooterButton = styled.button`
  min-height: 44px;
  padding: .7rem 1.1rem;
  border: 1px solid ${props => props.$whatsapp ? '#25D366' : props.$primary ? COLORS.accent : COLORS.border};
  border-radius: 10px;
  color: ${props => props.$whatsapp || props.$primary ? COLORS.white : COLORS.textSecondary};
  background: ${props => props.$whatsapp ? '#25D366' : props.$primary ? COLORS.accent : COLORS.white};
  font: inherit;
  font-weight: 800;
  cursor: ${props => props.disabled ? 'not-allowed' : 'pointer'};
  opacity: ${props => props.disabled ? .6 : 1};
  box-shadow: ${props => props.$whatsapp ? '0 5px 14px rgba(37,211,102,.24)' : 'none'};
  &:hover:not(:disabled) {
    background: ${props => props.$whatsapp ? '#1ebe5d' : props.$primary ? '#2f4039' : '#f7f8f7'};
    border-color: ${props => props.$whatsapp ? '#1ebe5d' : props.$primary ? '#2f4039' : COLORS.border};
  }
`;

const formatDate = (date) => date
  ? new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  : '';

export default function SmsLineupSidePanel({
  open,
  date,
  todayDate,
  tomorrowDate,
  onClose,
  onDateChange,
  message,
  setMessage,
  bookingCount,
  drivers,
  selectedDriverIds,
  setSelectedDriverIds,
  results,
  loading,
  onSend,
  onWhatsApp,
}) {
  if (!open) return null;

  const assignedLabel = `${bookingCount} assigned booking${bookingCount === 1 ? '' : 's'}`;

  return (
    <Overlay onClick={onClose}>
      <Panel role="dialog" aria-modal="true" aria-labelledby="sms-lineup-title" onClick={(event) => event.stopPropagation()}>
        <Header>
          <HeaderTitle>
            <HeaderIcon><MessageSquare size={22} /></HeaderIcon>
            <div>
              <h2 id="sms-lineup-title">Send SMS Line Up</h2>
              <p>Prepare and send the complete hearse schedule to assigned drivers.</p>
            </div>
          </HeaderTitle>
          <CloseButton type="button" aria-label="Close SMS lineup" onClick={onClose}><X size={20} /></CloseButton>
        </Header>

        <Body>
          <Summary>
            <Card>
              <Label htmlFor="sms-lineup-date"><Calendar size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />Lineup date</Label>
              <DateInput id="sms-lineup-date" type="date" value={date} onChange={(event) => onDateChange(event.target.value)} required />
              <QuickActions role="group" aria-label="Quick select SMS lineup date">
                <QuickButton type="button" $active={date === todayDate} onClick={() => onDateChange(todayDate)}>Today</QuickButton>
                <QuickButton type="button" $active={date === tomorrowDate} onClick={() => onDateChange(tomorrowDate)}>Tomorrow</QuickButton>
              </QuickActions>
            </Card>
            <Card>
              <Stat><StatIcon><Users size={20} /></StatIcon><div><strong>{bookingCount}</strong><span>assigned bookings</span></div></Stat>
            </Card>
            <Card>
              <Stat><StatIcon><Calendar size={20} /></StatIcon><div><strong>{formatDate(date)}</strong><span>{bookingCount ? 'Ready to send driver lineup' : 'No assigned bookings for this date'}</span></div></Stat>
            </Card>
          </Summary>

          <Workspace>
            <Card>
              <CardHeading><div><h3>Message preview</h3><p>Review the exact SMS before sending.</p></div><MessageSquare size={18} color={COLORS.accent} /></CardHeading>
              <MessageEditor
                id="sms-lineup-message"
                value={message}
                disabled={bookingCount === 0}
                placeholder={bookingCount === 0 ? 'Choose a date with assigned drivers to generate the lineup message.' : ''}
                onChange={(event) => setMessage(event.target.value)}
              />
              {bookingCount === 0 && <Helper>A lineup message is generated only for dates with assigned drivers.</Helper>}
            </Card>

            <Card>
              <CardHeading><div><h3>Select drivers <span style={{ fontWeight: 400, color: COLORS.textSecondary }}>(optional)</span></h3><p>Choose specific recipients.</p></div><Users size={18} color={COLORS.accent} /></CardHeading>
              <DriverList>
                {drivers.map((driver) => {
                  const id = String(driver.driver_id ?? driver.id ?? driver.driver_key ?? '');
                  const phone = driver.driver_phone || driver.phone || '';
                  const checked = selectedDriverIds.includes(id);
                  return (
                    <DriverOption key={id}>
                      <input type="checkbox" checked={checked} onChange={() => setSelectedDriverIds((current) => checked ? current.filter((item) => item !== id) : [...current, id])} />
                      <span style={{ minWidth: 0, flex: 1 }}><strong style={{ display: 'block', color: COLORS.ink }}>{driver.driver_name || driver.full_name || `Driver ${id}`}</strong><span style={{ color: COLORS.textSecondary, fontSize: '.8rem' }}>{phone || 'No phone number'}</span></span>
                    </DriverOption>
                  );
                })}
                {!drivers.length && <div style={{ padding: '.85rem', color: COLORS.textSecondary, fontSize: '.82rem' }}>No drivers found.</div>}
              </DriverList>
              <Helper>Leave all unchecked to send to every driver assigned to this date with a phone number.</Helper>
            </Card>
          </Workspace>

          {results && <Result $success={Boolean(results.sent)}>{results.sent} of {results.total} driver(s) sent.</Result>}
        </Body>

        <Footer>
          <FooterButton type="button" onClick={onClose} disabled={loading}>Cancel</FooterButton>
          <FooterButton type="button" $whatsapp onClick={onWhatsApp} disabled={loading || bookingCount === 0 || !message.trim()}><MessageCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />Send via WhatsApp</FooterButton>
          <FooterButton type="button" $primary onClick={onSend} disabled={loading || bookingCount === 0 || !message.trim()}><Send size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />{loading ? 'Sending…' : `Send SMS to ${assignedLabel}`}</FooterButton>
        </Footer>
      </Panel>
    </Overlay>
  );
}
