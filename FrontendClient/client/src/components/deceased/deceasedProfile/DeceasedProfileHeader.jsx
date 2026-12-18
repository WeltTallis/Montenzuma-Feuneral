import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ScheduleDispatchModal from './ScheduleDispatchModal';
import CustodyModal from './CustodyModal';
import styled, { keyframes, css } from 'styled-components';
import React, { useEffect, useState } from 'react';
import bwipjs from '@bwip-js/browser';


// ─── Colors defined locally (fixes styled-components error #12) ───
const C = {
  black: '#0a0a0a',
  dark: '#1a1a1a',
  mid: '#444444',
  gray: '#777777',
  border: '#e0e0e0',
  bgField: '#f7f7f5',
  white: '#ffffff',
  danger: '#dc2626',
  dangerDark: '#b91c1c',
  route: '#5F0F40',
  refresh: '#d97706',
  charges: '#000000ff',
  chargesDark: '#000000ff',
  scanner: '#0F3040',
  scannerDark: '#0c2530',
};

// ─── Animations ───
const scanMove = keyframes`
  0% { top: 0; opacity: 0; }
  20% { opacity: 1; }
  80% { opacity: 1; }
  100% { top: 100%; opacity: 0; }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

// ─── Back button (above the header bar) ───
const BackBtn = styled.button`
  font-size: 13px;
  font-weight: 600;
  color: ${C.danger};
  cursor: pointer;
  background: none;
  border: none;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px;
  font-family: 'Source Sans 3', sans-serif;
  &:hover { color: ${C.dangerDark}; }
`;

// ─── Profile header — barcode left, buttons right ───
const ProfileHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
  padding-left: 12px;

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: stretch;
    align-content: flex-start;
  }

  @media (min-width: 641px) and (max-width: 1024px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

// ─── Button group ───
const HeaderActions = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;

  @media (max-width: 640px) {
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  @media (min-width: 641px) and (max-width: 1024px) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
  }
`;

const HeightControl = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${C.dark};
  font-size: 13px;
  strong { font-weight: 700; }
`;

const HeightButton = styled.button`
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid ${C.border};
  border-radius: 4px;
  background: ${C.white};
  color: ${C.route};
  font: 800 14px 'Source Sans 3', sans-serif;
  cursor: pointer;
  &:hover { background: ${C.bgField}; border-color: ${C.gray}; }
  &:disabled { cursor: not-allowed; opacity: 0.6; }
`;

const HeightEditor = styled.form`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  input {
    width: 92px;
    height: 32px;
    padding: 0 8px;
    border: 1px solid ${C.border};
    border-radius: 4px;
    color: ${C.dark};
    font: inherit;
  }
  span { font-size: 12px; color: ${C.gray}; }
  @media (max-width: 640px) { width: 100%; input { flex: 1; min-width: 0; } }
`;

// ─── Base button ───
const Btn = styled.button`
  padding: 10px 16px;
  border-radius: 4px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  border: 1px solid ${C.border};
  background: ${C.white};
  color: ${C.dark};
  transition: 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: 'Source Sans 3', sans-serif;
  position: relative;
  overflow: hidden;

  &:hover { background: ${C.bgField}; border-color: ${C.gray}; }

  ${(p) => p.$primary && css`
    background: ${C.charges};
    color: white;
    border-color: ${C.charges};
    &:hover { background: ${C.chargesDark}; }
  `}

  ${(p) => p.$danger && css`
    background: ${C.danger};
    color: white;
    border-color: ${C.danger};
    &:hover { background: ${C.dangerDark}; }
  `}

  ${(p) => p.$route && css`
    background: ${C.route};
    color: white;
    border-color: ${C.route};
    &:hover { background: #4a0b33; }
  `}

  ${(p) => p.$scanner && css`
    background: ${C.scanner};
    color: white;
    border-color: ${C.scanner};
    &:hover { background: ${C.scannerDark}; }
  `}

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: rgba(16, 185, 129, 0.8);
    box-shadow: 0 0 8px 1px rgba(16, 185, 129, 0.7);
    top: 0;
    pointer-events: none;
    animation: ${scanMove} 2s infinite ease-in-out;
    animation-play-state: paused;
    opacity: 0;
  }

  ${(p) => p.$scan && css`
    &::after {
      animation-play-state: running;
    }
  `}

  @media (min-width: 641px) and (max-width: 1024px) {
    width: 100%;
    min-width: 0;
    padding: 10px 8px;
    font-size: 12px;
    white-space: nowrap;
  }
`;

// ─── Refresh button ───
const RefreshBtn = styled.button`
  padding: 10px 16px;
  border-radius: 4px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  border: 1px solid ${C.refresh};
  background: ${C.refresh};
  color: #ffffff;
  transition: 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: 'Source Sans 3', sans-serif;

  &:hover { background: #b45309; border-color: #b45309; }
  &:disabled { cursor: progress; opacity: 0.75; }
  &[data-refreshing='true'] svg { animation: ${spin} 0.8s linear infinite; }

  @media (min-width: 641px) and (max-width: 1024px) {
    width: 100%;
    min-width: 0;
    padding: 10px 8px;
    font-size: 12px;
    white-space: nowrap;
  }
`;

// ─── Barcode ───
const BarcodeBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  background: transparent;
  border: none;
  padding: 0;
  box-shadow: none;
`;

const BarcodeCode = styled.span`
  font-family: 'Courier New', monospace;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #00296B;
  white-space: nowrap;
`;

const Barcode = ({ value }) => {
  const canvasRef = React.useRef(null);

  React.useEffect(() => {
    if (canvasRef.current) {
      try {
        bwipjs.toCanvas(canvasRef.current, {
          bcid: 'code128',
          text: value || 'AWAITING-ID',
          scale: 2,
          height: 6,
          includetext: false,
          paddingwidth: 0,
          paddingheight: 0,
        });
      } catch (e) {
        console.error('Barcode generation error:', e);
      }
    }
  }, [value]);

  return <canvas ref={canvasRef} style={{ display: 'block', width: 'auto', height: 'auto', maxWidth: '100%' }} />;
};

// ─── Component ───
const DeceasedProfileHeader = ({ deceased, onSaveHeight, onBack, onTabSwitch, onCourtOrderHoldClick, courtOrderHold, scheduleDispatch, onRefresh, refreshing = false, onScanClick }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pathParams = useParams();
  const deceasedId = searchParams.get('id') || pathParams.id;
  const [showCustody, setShowCustody] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showScheduleDispatchModal, setShowScheduleDispatchModal] = useState(false);
  const [editingHeight, setEditingHeight] = useState(false);
  const [heightDraft, setHeightDraft] = useState('');
  const [savingHeight, setSavingHeight] = useState(false);

  const displayId = deceased?.deceased_id || deceased?.id;
  const admissionNo = deceased?.admission_number || deceased?.admission_no || '—';

  useEffect(() => {
    setHeightDraft(deceased?.height_cm == null ? '' : String(deceased.height_cm));
  }, [deceased?.height_cm]);

  const saveHeight = async (event) => {
    event.preventDefault();
    const heightCm = Number(heightDraft);
    if (!Number.isFinite(heightCm) || heightCm <= 0 || heightCm > 300) return;
    setSavingHeight(true);
    try {
      if (await onSaveHeight(heightCm)) setEditingHeight(false);
    } finally {
      setSavingHeight(false);
    }
  };

  const navigateToReleaseForm = () => {
    let slug = localStorage.getItem('tenantSlug') || '';
    if (!slug || slug === 'dashboard' || slug === 'default') {
      const userStr = localStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : {};
      slug = user?.parentTenantSlug || user?.tenantSlug || slug;
    }
    navigate(`/${slug}/release-form/${deceasedId || displayId}`, {
      state: { deceasedData: deceased }
    });
  };

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => setScanning(false), 3000);
    if (onScanClick) onScanClick();
  };

  return (
    <>
      {showCustody && <CustodyModal deceased={deceased} deceasedId={deceasedId || displayId} onClose={() => setShowCustody(false)} onSaved={() => onRefresh?.()} />}

      <BackBtn onClick={onBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        Back to List
      </BackBtn>

      <ProfileHeader>
        {/* Barcode at top-left */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <BarcodeBox title="Admission barcode">
              <Barcode value={admissionNo !== '—' ? admissionNo : 'AWAITING-ID'} />
            </BarcodeBox>
            <BarcodeCode style={{ fontWeight: 700, fontSize: 9, color: '#000000', whiteSpace: 'nowrap', textAlign: 'center' }}>
              {displayId}
            </BarcodeCode>
            <BarcodeCode style={{ fontWeight: 700, fontSize: 9, color: '#000000', whiteSpace: 'nowrap', textAlign: 'center' }}>
              {admissionNo !== '—' ? admissionNo : 'AWAITING-ID'}
            </BarcodeCode>
          </div>
        </div>

        {/* Action buttons at top-right */}
        <HeaderActions>
          <HeightControl>
            {editingHeight ? (
              <HeightEditor onSubmit={saveHeight}>
                <input
                  type="number"
                  min="1"
                  max="300"
                  step="0.1"
                  value={heightDraft}
                  onChange={(event) => setHeightDraft(event.target.value)}
                  aria-label="Deceased height in centimeters"
                  placeholder="Height"
                  autoFocus
                  required
                />
                <span>cm</span>
                <Btn type="submit" disabled={savingHeight || !heightDraft || Number(heightDraft) <= 0 || Number(heightDraft) > 300}>
                  {savingHeight ? 'Saving…' : 'Save'}
                </Btn>
                <Btn type="button" onClick={() => {
                  setHeightDraft(deceased?.height_cm == null ? '' : String(deceased.height_cm));
                  setEditingHeight(false);
                }} disabled={savingHeight}>Cancel</Btn>
              </HeightEditor>
            ) : (
              <>
                <HeightButton
                  type="button"
                  onClick={() => setEditingHeight(true)}
                  disabled={!deceased}
                  aria-label={deceased?.height_cm == null ? 'Add deceased height' : 'Edit deceased height'}
                  title={deceased?.height_cm == null ? 'Add height' : 'Edit height'}
                >
                  H
                </HeightButton>
                {deceased?.height_cm != null && (
                  <strong>{Number(deceased.height_cm).toLocaleString(undefined, { maximumFractionDigits: 2 })} cm</strong>
                )}
              </>
            )}
          </HeightControl>

          <RefreshBtn
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            data-refreshing={refreshing ? 'true' : 'false'}
            title="Reload this profile from the server"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </RefreshBtn>

          <Btn $route onClick={() => setShowCustody(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            Custody
          </Btn>

          <Btn $scanner $scan={scanning} onClick={handleScan} title="Scan a paper document and upload it straight to this profile's documents">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7V5a2 2 0 0 1 2-2h2" />
              <path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
              <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <rect x="7" y="7" width="10" height="10" rx="1" />
              <path d="M7 12h10" />
            </svg>
            Scanner
          </Btn>

          {onCourtOrderHoldClick && (
            <Btn
              $primary={!courtOrderHold?.isOnHold}
              $danger={courtOrderHold?.isOnHold}
              onClick={onCourtOrderHoldClick}
              title={courtOrderHold?.isOnHold ? 'View or lift the court-order hold' : 'Place this deceased on hold under a court order'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3h8v6H8zM6 9h12v12H6zM10 14h4M10 17h4" />
              </svg>
              {courtOrderHold?.isOnHold ? 'On Hold · Court Order' : 'Court Order / On Hold'}
            </Btn>
          )}

          {showScheduleDispatchModal && (
            <ScheduleDispatchModal
              deceasedId={deceasedId}
              initialDate={deceased?.dispatch_date || deceased?.scheduled_dispatch_date || ''}
              initialScheduledBy={deceased?.dispatch_scheduled_by || deceased?.scheduled_by || ''}
              onClose={() => setShowScheduleDispatchModal(false)}
              onSchedule={(date, notes) => scheduleDispatch(date, notes)}
            />
          )}

          <Btn $primary onClick={() => setShowScheduleDispatchModal(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 6h8M9 18h6" />
            </svg>
            Schedule Dispatch
          </Btn>

          <Btn $danger onClick={navigateToReleaseForm}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5 5 5-5" />
              <path d="M12 15V3" />
            </svg>
            Release Body
          </Btn>
        </HeaderActions>
      </ProfileHeader>
    </>
  );
};

export default DeceasedProfileHeader;
