import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import api from '../../../api/axios';
import { getTenantHeaders } from '../../../api/endpoints';
import { showToast } from '../../../utils/toast';

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1400;
  display: grid;
  place-items: center;
  padding: 18px;
  background: rgba(15, 23, 42, .55);
`;

const Panel = styled.div`
  width: min(520px, 100%);
  max-height: min(90vh, 760px);
  overflow: auto;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 24px 70px rgba(15, 23, 42, .24);
`;

const Header = styled.div`
  padding: 22px 24px 16px;
  border-bottom: 1px solid #e5e7eb;
`;

const Title = styled.h2`
  margin: 0;
  color: #172033;
  font-size: 19px;
  font-weight: 750;
`;

const Subtitle = styled.p`
  margin: 6px 0 0;
  color: #64748b;
  font-size: 13px;
  line-height: 1.5;
`;

const Body = styled.div`
  display: grid;
  gap: 16px;
  padding: 20px 24px;
`;

const Status = styled.div`
  padding: 12px 14px;
  border: 1px solid ${({ $active }) => ($active ? '#fecaca' : '#dbeafe')};
  border-radius: 8px;
  background: ${({ $active }) => ($active ? '#fef2f2' : '#eff6ff')};
  color: ${({ $active }) => ($active ? '#991b1b' : '#1e40af')};
  font-size: 13px;
  font-weight: 650;
`;

const Field = styled.label`
  display: grid;
  gap: 6px;
  color: #334155;
  font-size: 12px;
  font-weight: 700;
`;

const Input = styled.input`
  width: 100%;
  padding: 10px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  color: #172033;
  font: inherit;
  font-weight: 400;
  &:focus { outline: 2px solid #93c5fd; border-color: #3b82f6; }
`;

const TextArea = styled.textarea`
  width: 100%;
  min-height: 96px;
  resize: vertical;
  padding: 10px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  color: #172033;
  font: inherit;
  font-weight: 400;
  &:focus { outline: 2px solid #93c5fd; border-color: #3b82f6; }
`;

const Details = styled.div`
  display: grid;
  gap: 8px;
  color: #475569;
  font-size: 13px;
  overflow-wrap: anywhere;
`;

const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  padding: 16px 24px 22px;
  border-top: 1px solid #e5e7eb;
`;

const Button = styled.button`
  padding: 9px 14px;
  border: 1px solid ${({ $danger }) => ($danger ? '#b91c1c' : '#cbd5e1')};
  border-radius: 7px;
  background: ${({ $danger }) => ($danger ? '#b91c1c' : '#fff')};
  color: ${({ $danger }) => ($danger ? '#fff' : '#334155')};
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  &:disabled { opacity: .55; cursor: not-allowed; }
`;

const CourtOrderHoldModal = ({ isOpen, deceasedId, branchSlug, hold, onClose, onUpdated }) => {
  const [record, setRecord] = useState(hold);
  const [courtOrderReference, setCourtOrderReference] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !deceasedId) return undefined;
    let cancelled = false;
    setLoadingStatus(true);
    api.get(`/deceased/${encodeURIComponent(deceasedId)}/court-order-hold`, {
      headers: getTenantHeaders(branchSlug),
    }).then((response) => {
      if (!response.data?.success) throw new Error(response.data?.message || 'Unable to load hold status');
      if (cancelled) return;
      const current = response.data.data;
      setRecord(current);
      setCourtOrderReference(current?.courtOrderReference || '');
      setNotes(current?.notes || '');
    }).catch((error) => {
      if (cancelled) return;
      console.error('Error loading court-order hold:', error);
      setRecord(null);
      showToast.error(error.response?.data?.message || error.message || 'Unable to verify hold status');
    }).finally(() => {
      if (!cancelled) setLoadingStatus(false);
    });
    return () => { cancelled = true; };
  }, [isOpen, deceasedId, branchSlug]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event) => { if (event.key === 'Escape' && !saving) onClose(); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, saving]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!record || saving) return;
    setSaving(true);
    try {
      const isOnHold = !record.isOnHold;
      const response = await api.put(
        `/deceased/${encodeURIComponent(deceasedId)}/court-order-hold`,
        isOnHold ? { isOnHold, courtOrderReference, notes } : { isOnHold },
        { headers: getTenantHeaders(branchSlug) }
      );
      if (!response.data?.success) throw new Error(response.data?.message || 'Unable to update hold status');
      const updated = response.data.data;
      setRecord(updated);
      onUpdated?.(updated);
      showToast.success(response.data.message || (isOnHold ? 'Court-order hold placed' : 'Court-order hold lifted'));
      onClose();
    } catch (error) {
      console.error('Error updating court-order hold:', error);
      showToast.error(error.response?.data?.message || error.message || 'Unable to update hold status');
    } finally {
      setSaving(false);
    }
  };

  const isOnHold = Boolean(record?.isOnHold);

  return (
    <Overlay onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <Panel role="dialog" aria-modal="true" aria-labelledby="court-hold-title">
        <Header>
          <Title id="court-hold-title">{isOnHold ? 'Court Order Hold' : 'Place On Hold'}</Title>
          <Subtitle>
            A court-order hold blocks release of this deceased until the hold is lifted.
          </Subtitle>
        </Header>

        <form onSubmit={handleSubmit}>
          <Body>
            {loadingStatus && <Status>Checking the current hold status…</Status>}
            {!loadingStatus && record && (
              isOnHold ? (
                <>
                  <Status $active>ON HOLD · BODY RELEASE IS BLOCKED</Status>
                  <Details>
                    {record.courtOrderReference && <div><strong>Order reference:</strong> {record.courtOrderReference}</div>}
                    {record.notes && <div><strong>Notes:</strong> {record.notes}</div>}
                    {record.placedAt && <div><strong>Placed:</strong> {new Date(record.placedAt).toLocaleString()}</div>}
                    {record.placedBy && <div><strong>Recorded by:</strong> {record.placedBy}</div>}
                  </Details>
                </>
              ) : (
                <>
                  <Status>This deceased is not currently on hold.</Status>
                  <Field>
                    Court order reference <span>(optional)</span>
                    <Input maxLength={255} value={courtOrderReference} onChange={(event) => setCourtOrderReference(event.target.value)} />
                  </Field>
                  <Field>
                    Notes <span>(optional)</span>
                    <TextArea maxLength={5000} value={notes} onChange={(event) => setNotes(event.target.value)} />
                  </Field>
                </>
              )
            )}
            {!loadingStatus && !record && <Status $active>Hold status could not be verified. Close and try again before changing this record.</Status>}
          </Body>

          <Footer>
            <Button type="button" disabled={saving} onClick={onClose}>Cancel</Button>
            {record && (
              <Button type="submit" $danger={isOnHold} disabled={loadingStatus || saving}>
                {saving ? 'Saving…' : isOnHold ? 'Lift Hold' : 'Place On Hold'}
              </Button>
            )}
          </Footer>
        </form>
      </Panel>
    </Overlay>
  );
};

export default CourtOrderHoldModal;
