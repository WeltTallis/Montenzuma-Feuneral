import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { C, formatDate, formatDateTime } from './theme';
import api from '../../../api/axios';
import { getTenantHeaders } from '../../../api/endpoints';

const SectionHead = styled.div`
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  padding-bottom: 4px;
  border-bottom: 2px solid ${C.black};
  color: ${C.black};
  span { opacity: 0.5; font-size: 10px; }
  ${p => p.$mt0 && 'margin-top: 0;'}
  ${p => p.$primary && `
    background: ${C.black}; color: white;
    padding: 8px 16px; border-radius: 2px;
    border-bottom: none; width: 100%;
  `}
`;

const DetailGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px 24px;
  margin-bottom: 24px;
`;

const TwoColGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.5rem 2rem;
  margin-bottom: 24px;
`;

const Col = styled.div` min-width: 0; `;

const DetailItem = styled.div`
  display: flex; flex-direction: column; gap: 6px;
  min-width: 0; padding: 12px 14px;
  border: none; border-radius: 10px; background: white;
  ${p => p.$full && 'grid-column: 1 / -1;'}
`;

const DetailLabel = styled.span`
  font-size: 10px; font-weight: 700;
  letter-spacing: 0.12em; text-transform: uppercase;
  color: ${C.gray};
`;

const DetailValue = styled.div`
  font-size: 15px; font-weight: 600;
  color: ${C.black}; word-break: break-word;
  line-height: 1.4;
  ${p => p.$muted && `color: ${C.gray}; font-weight: 500;`}
  ${p => p.$hl && `
    color: #5F0F40; font-weight: 800;
    font-size: 16px; letter-spacing: 0.01em;
    text-shadow: 0 0 12px rgba(95, 15, 64, 0.12);
  `}
`;

const Btn = styled.button`
  padding: 8px 16px; border-radius: 4px;
  font-weight: 600; font-size: 13px;
  cursor: pointer; border: 1px solid ${C.border || '#e0e0e0'};
  background: white; color: ${C.dark || '#1a1a1a'};
  transition: 0.15s; display: inline-flex;
  align-items: center; justify-content: center;
  gap: 6px; font-family: 'Source Sans 3', sans-serif;
  &:hover {
    background: ${C.bgField || '#f7f7f5'};
    border-color: ${C.gray || '#777777'};
  }
  ${p => p.$primary && `
    background: ${C.black}; color: white;
    border-color: ${C.black};
    &:hover { background: #333; border-color: #333; }
  `}
  ${p => p.$success && `
    background: ${C.success || '#059669'}; color: white;
    border-color: ${C.success || '#059669'};
    &:hover { background: #047857; border-color: #047857; }
  `}
`;

const ChecklistItem = styled.div`
  display: flex; align-items: center; gap: 10px;
  margin-bottom: 12px;
  &:last-child { margin-bottom: 0; }
  .icon {
    width: 20px; height: 20px; border-radius: 50%;
    display: flex; align-items: center;
    justify-content: center; font-size: 12px;
    flex-shrink: 0;
    &.success { background: ${C.successBg || '#d1fae5'}; color: ${C.success || '#10b981'}; }
    &.pending { background: ${C.bgField || '#f7f7f5'}; color: ${C.gray || '#777777'}; border: 1px solid ${C.borderLight || '#e0e0e0'}; }
  }
  span { font-size: 14px; color: ${C.black}; }
  span.muted { color: ${C.gray}; }
`;

const isEnabledFlag = (value) => value === true || value === 1 || /^(1|true|yes)$/i.test(String(value || ''));

const calendarDateValue = (value) => {
  const match = String(value || '').match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : value;
};


const EmbalmingConsentTab = ({ deceased, deceasedId, refreshVersion = 0, branchSlug }) => {
  const d = deceased || {};
  const admissionNumber = d.admission_number || d.admission_no || deceasedId;
  const deceasedName = d.full_name || d.name_of_deceased || d.name || d.fullname || '';
  const [consentData, setConsentData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchConsentDetails = async () => {
      if (!deceasedId) return;
      setIsLoading(true);
      const headers = { ...getTenantHeaders(branchSlug) };

      try {
        const response = await api.get(`/embalming/by-deceased/${encodeURIComponent(deceasedId)}`, { headers });
        if (response.data?.success && response.data?.data) {
          if (!cancelled) setConsentData(response.data.data);
          setIsLoading(false);
          return;
        }
      } catch { }

      if (!cancelled) {
        const embalmed = isEnabledFlag(d.admission_status === 'embalmed') || isEnabledFlag(d.embalmed);
        setConsentData(embalmed ? {
          id: d.deceased_id || deceasedId,
          deceased_name: deceasedName,
          admission_number: admissionNumber,
          consent_date: d.embalmed_date || d.updated_at || d.created_at || '',
          next_of_kin: d.contact_person || '',
          relationship: d.relationship || '',
          branch: d.branch_code || '',
          mortician: d.receiving_officer || '',
          body_condition: d.body_status || '',
          place_of_death: d.place_of_death || '',
          is_embalmed: true,
        } : null);
        setIsLoading(false);
      }
    };

    fetchConsentDetails();
    return () => { cancelled = true; };
  }, [deceasedId, admissionNumber, deceasedName, refreshVersion, branchSlug, d.embalmed, d.admission_status, d.embalmed_date]);

  const isEmbalmed = consentData?.is_embalmed || isEnabledFlag(d.admission_status === 'embalmed') || isEnabledFlag(d.embalmed);

  return (
    <>
      {isEmbalmed ? (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          padding: '12px 16px', marginBottom: 24, borderRadius: 8,
          background: C.successBg || '#ecfdf5', border: `1px solid ${C.success || '#059669'}44`,
        }}>
          <i className="fas fa-flask" style={{ color: C.success || '#059669', fontSize: 18 }}></i>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontWeight: 700, color: C.success || '#059669', fontSize: 14 }}>
              EMBALMING CONSENT RECORDED{consentData?.id ? ` — ${consentData.id}` : ''}
            </div>
            <div style={{ fontSize: 12, color: C.gray }}>
              {consentData?.consent_date
                ? `Body embalmed on ${formatDate(calendarDateValue(consentData.consent_date))}`
                : 'Embalming consent has been recorded for this deceased.'}
            </div>
          </div>
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          padding: '12px 16px', marginBottom: 24, borderRadius: 8,
          background: C.bgField || '#f7f7f5', border: `1px solid ${C.borderLight || '#e0e0e0'}`,
        }}>
          <i className="fas fa-flask" style={{ color: C.gray, fontSize: 16 }}></i>
          <div style={{ flex: 1, minWidth: 200, fontSize: 13, color: C.gray }}>
            No embalming consent has been recorded for this deceased yet.
          </div>
        </div>
      )}

      <TwoColGrid>
        <Col>
          <SectionHead $mt0><span>01</span> Embalming Consent Details</SectionHead>
          <DetailGrid>
            <DetailItem>
              <DetailLabel>Embalmed</DetailLabel>
              <DetailValue $hl>{isEmbalmed ? 'Yes' : 'No'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Consent Date</DetailLabel>
              <DetailValue>{consentData?.consent_date ? formatDate(calendarDateValue(consentData.consent_date)) : '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Admission Number</DetailLabel>
              <DetailValue $mono>{admissionNumber || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Deceased</DetailLabel>
              <DetailValue>{deceasedName || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Body Condition</DetailLabel>
              <DetailValue>{consentData?.body_condition || d.body_status || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Place of Death</DetailLabel>
              <DetailValue>{consentData?.place_of_death || d.place_of_death || '—'}</DetailValue>
            </DetailItem>
          </DetailGrid>
        </Col>

        <Col>
          <SectionHead $mt0><span>02</span> Next of Kin / Authorized Signatory</SectionHead>
          <DetailGrid>
            <DetailItem>
              <DetailLabel>Name</DetailLabel>
              <DetailValue>{consentData?.next_of_kin || d.contact_person || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Relationship</DetailLabel>
              <DetailValue>{consentData?.relationship || d.relationship || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Branch</DetailLabel>
              <DetailValue>{consentData?.branch || d.branch_code || '—'}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>Mortician / Officer</DetailLabel>
              <DetailValue>{consentData?.mortician || d.receiving_officer || '—'}</DetailValue>
            </DetailItem>
            <DetailItem $full>
              <DetailLabel>Recorded On</DetailLabel>
              <DetailValue>{consentData?.created_at ? formatDateTime(consentData.created_at) : (consentData?.consent_date ? formatDateTime(consentData.consent_date) : '—')}</DetailValue>
            </DetailItem>
          </DetailGrid>
        </Col>
      </TwoColGrid>

      <SectionHead $mt0><span>03</span> Consent Checklist</SectionHead>
      <DetailGrid>
        <DetailItem>
          <DetailLabel>Consent Obtained</DetailLabel>
          <ChecklistItem>
            <div className={`icon ${isEmbalmed ? 'success' : 'pending'}`}>
              {isEmbalmed ? '✓' : '○'}
            </div>
            <span>Next of kin / authorized representative has given embalming consent</span>
          </ChecklistItem>
        </DetailItem>
        <DetailItem>
          <DetailLabel>Body Prepared</DetailLabel>
          <ChecklistItem>
            <div className={`icon ${isEmbalmed ? 'success' : 'pending'}`}>
              {isEmbalmed ? '✓' : '○'}
            </div>
            <span>{isEmbalmed ? 'Body has been embalmed' : 'Awaiting embalming procedure'}</span>
          </ChecklistItem>
        </DetailItem>
        <DetailItem>
          <DetailLabel>Documentation</DetailLabel>
          <ChecklistItem>
            <div className={`icon ${consentData ? 'success' : 'pending'}`}>
              {consentData ? '✓' : '○'}
            </div>
            <span>{consentData ? 'Embalming consent record on file' : 'No consent documentation recorded'}</span>
          </ChecklistItem>
        </DetailItem>
      </DetailGrid>

      {!isEmbalmed && (
        <div style={{ marginTop: 24, padding: 16, borderRadius: 8, border: `1px dashed ${C.borderLight || '#e0e0e0'}`, background: C.bgField || '#f7f7f5' }}>
          <SectionHead $mt0><span>04</span> Record Embalming Consent</SectionHead>
          <p style={{ fontSize: 13, color: C.gray, marginBottom: 12 }}>
            To record embalming consent for this deceased, use the Embalming Consent form
            from the reception portal or create a new embalming record.
          </p>
          <Btn $primary onClick={() => {
            window.open('/embalming-consent', '_blank');
          }}>
            <i className="fas fa-flask" style={{ fontSize: 12, marginRight: 6 }}></i>
            Open Embalming Consent Form
          </Btn>
        </div>
      )}
    </>
  );
};

export default EmbalmingConsentTab;

