import React, { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Calendar, Clock, FileText, Shield, User, X } from '../../../utils/icons/icons';
import api from '../../../api/axios';
import { ENDPOINTS, getTenantHeaders } from '../../../api/endpoints';
import { showToast } from '../../../utils/toast';

const C = {
  black: '#0a0a0a',
  dark: '#1a1a1a',
  gray: '#777777',
  border: '#c8c8c8',
  borderLight: '#e0e0e0',
  bgField: '#f7f7f5',
  white: '#ffffff',
  danger: '#b91c1c',
  dangerBg: '#fef2f2',
  success: '#047857',
  successBg: '#ecfdf5',
  headFrom: '#0f3040',
  headTo: '#163f52',
};

const slideIn = keyframes`
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Scrim = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1400;
  background: rgba(10, 10, 10, .42);
  animation: ${fadeIn} .18s ease-out;
`;

const Panel = styled.aside`
  position: fixed;
  inset: 0 0 0 auto;
  z-index: 1401;
  display: flex;
  flex-direction: column;
  width: min(680px, 100vw);
  height: 100dvh;
  overflow: hidden;
  border-left: 1px solid ${C.border};
  background: ${C.white};
  box-shadow: -18px 0 44px -18px rgba(10, 10, 10, .35);
  animation: ${slideIn} .2s ease-out;
`;

const PanelHead = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 24px;
  flex: 0 0 auto;
  background: linear-gradient(135deg, ${C.headFrom} 0%, ${C.headTo} 100%);
  border-bottom: 1px solid #0b2936;
  box-shadow: 0 8px 18px rgba(15, 48, 64, .16);
`;

const HeadingGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const HeadIcon = styled.span`
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 8px;
  background: rgba(255, 255, 255, .12);
  border: 1px solid rgba(255, 255, 255, .18);
  color: ${C.white};
`;

const PanelTitle = styled.h2`
  margin: 0;
  color: ${C.white};
  font: 700 17px 'Merriweather', Georgia, serif;
`;

const PanelSubtitle = styled.p`
  margin: 5px 0 0;
  color: rgba(255, 255, 255, .75);
  font: 11px 'Source Sans 3', -apple-system, sans-serif;
  letter-spacing: .035em;
`;

const CloseButton = styled.button`
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border: 1px solid rgba(255, 255, 255, .28);
  border-radius: 50%;
  background: rgba(255, 255, 255, .08);
  color: ${C.white};
  cursor: pointer;
  &:hover { background: rgba(255, 255, 255, .18); }
  &:disabled { opacity: .5; cursor: not-allowed; }
`;

const PanelBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: ${C.border} transparent;
`;

const Strip = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding: 13px 14px;
  border: 1px solid ${C.borderLight};
  border-radius: 8px;
  background: ${C.bgField};
`;

const Avatar = styled.div`
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 50%;
  background: ${C.headFrom};
  color: ${C.white};
  font: 700 16px 'Merriweather', Georgia, serif;
`;

const StripName = styled.div`
  color: ${C.dark};
  font-size: 14px;
  font-weight: 700;
`;

const StripMeta = styled.div`
  margin-top: 3px;
  color: ${C.gray};
  font-size: 11px;
  overflow-wrap: anywhere;
`;

const Section = styled.section`
  margin-bottom: 20px;
`;

const SectionLabel = styled.h3`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 9px;
  color: ${C.gray};
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .16em;
  text-transform: uppercase;
  &::after { content: ''; height: 1px; flex: 1; background: ${C.borderLight}; }
`;

const StatusBanner = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid ${({ $active }) => ($active ? '#fecaca' : '#a7f3d0')};
  border-radius: 8px;
  background: ${({ $active }) => ($active ? C.dangerBg : C.successBg)};
  color: ${({ $active }) => ($active ? C.danger : C.success)};
  font-size: 12px;
  line-height: 1.5;
`;

const StatusCopy = styled.div`
  min-width: 0;
  strong { display: block; font-size: 12px; }
  span { display: block; margin-top: 2px; }
`;

const Field = styled.label`
  display: grid;
  gap: 6px;
  margin-bottom: 15px;
  color: ${C.dark};
  font-size: 12px;
  font-weight: 700;
`;

const Optional = styled.span`
  color: ${C.gray};
  font-size: 11px;
  font-weight: 400;
`;

const Input = styled.input`
  width: 100%;
  padding: 10px 11px;
  border: 1px solid ${C.border};
  border-radius: 7px;
  background: ${C.white};
  color: ${C.dark};
  font: 13px 'Source Sans 3', -apple-system, sans-serif;
  &:focus { outline: 2px solid rgba(37, 99, 235, .2); border-color: #2563eb; }
`;

const TextArea = styled.textarea`
  width: 100%;
  min-height: 100px;
  resize: vertical;
  padding: 10px 11px;
  border: 1px solid ${C.border};
  border-radius: 7px;
  background: ${C.white};
  color: ${C.dark};
  font: 13px 'Source Sans 3', -apple-system, sans-serif;
  &:focus { outline: 2px solid rgba(37, 99, 235, .2); border-color: #2563eb; }
`;

const InfoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  @media (max-width: 420px) { grid-template-columns: 1fr; }
`;

const InfoCard = styled.div`
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid ${C.borderLight};
  border-radius: 7px;
  background: ${C.white};
`;

const InfoLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  color: ${C.gray};
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
`;

const InfoValue = styled.div`
  margin-top: 5px;
  color: ${C.dark};
  font-size: 12px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
`;

const NotesCard = styled.div`
  margin-top: 9px;
  padding: 12px;
  border-left: 3px solid ${C.headTo};
  border-radius: 4px;
  background: ${C.bgField};
  color: ${C.dark};
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const EmptyState = styled.div`
  padding: 14px;
  border: 1px dashed ${C.border};
  border-radius: 8px;
  color: ${C.gray};
  font-size: 12px;
  line-height: 1.5;
`;

const HistoryList = styled.div`
  display: grid;
  gap: 9px;
`;

const HistoryItem = styled.div`
  padding: 12px;
  border: 1px solid ${C.borderLight};
  border-left: 3px solid ${({ $lifted }) => ($lifted ? C.success : C.headTo)};
  border-radius: 6px;
  background: ${C.white};
`;

const HistoryTitle = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  color: ${C.dark};
  font-size: 12px;
  font-weight: 700;
`;

const HistoryMeta = styled.div`
  margin-top: 5px;
  color: ${C.gray};
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
`;

const FileActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
`;

const InlineButton = styled.button`
  min-height: 30px;
  padding: 5px 9px;
  border: 1px solid ${({ $danger }) => ($danger ? '#fecaca' : C.border)};
  border-radius: 5px;
  background: ${({ $danger }) => ($danger ? C.dangerBg : C.white)};
  color: ${({ $danger }) => ($danger ? C.danger : C.dark)};
  font: 700 11px 'Source Sans 3', -apple-system, sans-serif;
  cursor: pointer;
  &:hover:not(:disabled) { filter: brightness(.96); }
  &:disabled { opacity: .55; cursor: not-allowed; }
`;

const UploadInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
`;

const UploadButton = styled.label`
  min-height: 30px;
  display: inline-flex;
  align-items: center;
  padding: 5px 9px;
  border: 1px solid ${C.border};
  border-radius: 5px;
  background: ${C.white};
  color: ${C.dark};
  font: 700 11px 'Source Sans 3', -apple-system, sans-serif;
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  opacity: ${({ $disabled }) => ($disabled ? '.55' : '1')};
`;

const PreviewOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1500;
  display: grid;
  place-items: center;
  padding: 18px;
  background: rgba(10, 10, 10, .72);
`;

const PreviewPanel = styled.div`
  width: min(1000px, 100%);
  height: min(88dvh, 900px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 9px;
  background: ${C.white};
  box-shadow: 0 20px 60px rgba(0, 0, 0, .35);
`;

const PreviewHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid ${C.borderLight};
  color: ${C.dark};
  font-size: 13px;
  font-weight: 700;
`;

const PreviewFrame = styled.iframe`
  flex: 1;
  width: 100%;
  min-height: 0;
  border: 0;
`;

const Footer = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 0 auto;
  padding: 14px 24px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid ${C.borderLight};
  background: ${C.white};
  @media (max-width: 420px) { flex-direction: column-reverse; }
`;

const Button = styled.button`
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 14px;
  border: 1px solid ${({ $primary, $danger }) => ($primary ? C.headFrom : $danger ? C.danger : C.border)};
  border-radius: 6px;
  background: ${({ $primary, $danger }) => ($primary ? C.headFrom : $danger ? C.danger : C.white)};
  color: ${({ $primary, $danger }) => ($primary || $danger ? C.white : C.dark)};
  font: 700 12px 'Source Sans 3', -apple-system, sans-serif;
  cursor: pointer;
  &:hover:not(:disabled) { filter: brightness(.94); }
  &:disabled { opacity: .55; cursor: not-allowed; }
  @media (max-width: 420px) { width: 100%; }
`;

const formatTimestamp = (value) => {
  if (!value) return '—';
  const date = new Date(String(value).includes('T') ? value : String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
const timestampParts = (value) => {
  const [date, time] = formatTimestamp(value).split(', ');
  return { date, time: time || '—' };
};
const CourtOrderHoldModal = ({ isOpen, deceasedId, branchSlug, deceased, hold, onClose, onUpdated }) => {
  const [record, setRecord] = useState(hold);
  const [courtOrderReference, setCourtOrderReference] = useState('');
  const [notes, setNotes] = useState('');
  const [courtOrderFile, setCourtOrderFile] = useState(null);
  const [uploadedCourtOrder, setUploadedCourtOrder] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewShouldPrint, setPreviewShouldPrint] = useState(false);
  const previewFrameRef = useRef(null);
  const previewRequestRef = useRef(0);

  useEffect(() => {
    if (!isOpen || !deceasedId) return undefined;
    let cancelled = false;
    setLoadingStatus(true);
    api.get(ENDPOINTS.DECEASED.COURT_ORDER_HOLD(deceasedId), {
      headers: getTenantHeaders(branchSlug),
    }).then((response) => {
      if (!response.data?.success) throw new Error(response.data?.message || 'Unable to load hold status');
      if (cancelled) return;
      const current = response.data.data;
      setRecord(current);
      setCourtOrderReference(current?.courtOrderReference || '');
      setNotes(current?.notes || '');
      setCourtOrderFile(null);
      setUploadedCourtOrder(null);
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
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || saving) return;
      if (preview) {
        previewRequestRef.current += 1;
        setPreview(null);
        setPreviewLoading(false);
        setPreviewShouldPrint(false);
      }
      else onClose();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, preview, saving]);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  useEffect(() => {
    if (isOpen) return;
    previewRequestRef.current += 1;
    setPreview(null);
    setPreviewLoading(false);
    setPreviewError('');
    setPreviewShouldPrint(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!record || saving) return;
    const isOnHold = !record.isOnHold;
    if (isOnHold && !courtOrderFile && !uploadedCourtOrder) {
      showToast.error('Attach the court-order document before placing this hold');
      return;
    }

    setSaving(true);
    try {
      let document = uploadedCourtOrder;
      if (isOnHold && !document) {
        document = await uploadCourtOrderFile(courtOrderFile);
        setUploadedCourtOrder(document);
      }

      const response = await api.put(
        ENDPOINTS.DECEASED.COURT_ORDER_HOLD(deceasedId),
        isOnHold ? {
          isOnHold,
          courtOrderReference,
          courtOrderDocumentId: document.document_id,
          courtOrderDocumentName: document.original_name || courtOrderFile?.name,
          notes,
        } : { isOnHold },
        { headers: getTenantHeaders(branchSlug) }
      );
      if (!response.data?.success) throw new Error(response.data?.message || 'Unable to update hold status');
      const updated = response.data.data;
      setRecord(updated);
      setCourtOrderFile(null);
      setUploadedCourtOrder(null);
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

  const uploadCourtOrderFile = async (file) => {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('deceasedId', String(deceasedId));
    formData.append('category', 'Court Order');
    formData.append('documentName', file.name);
    const response = await api.post('/documents/upload', formData, {
      headers: {
        ...getTenantHeaders(branchSlug),
        'Content-Type': null,
      },
      withCredentials: true,
    });
    const uploaded = response.data?.data;
    if (!response.data?.success || !uploaded?.document_id) {
      throw new Error(response.data?.message || 'Could not upload the court-order document');
    }
    return uploaded;
  };

  const handleReplacementUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !record?.isOnHold || saving) return;

    setSaving(true);
    try {
      const uploaded = await uploadCourtOrderFile(file);
      const response = await api.put(
        ENDPOINTS.DECEASED.COURT_ORDER_HOLD(deceasedId),
        {
          isOnHold: true,
          replaceDocument: true,
          courtOrderDocumentId: uploaded.document_id,
          courtOrderDocumentName: uploaded.original_name || file.name,
        },
        { headers: getTenantHeaders(branchSlug) }
      );
      if (!response.data?.success) throw new Error(response.data?.message || 'Unable to attach replacement document');
      setRecord(response.data.data);
      onUpdated?.(response.data.data);
      showToast.success('Court-order document uploaded and attached');
    } catch (error) {
      console.error('Error replacing court-order document:', error);
      showToast.error(error.response?.data?.message || error.message || 'Unable to upload replacement document');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDocument = async (documentId, name, printAfterLoad = false) => {
    if (!documentId) return;
    const requestId = ++previewRequestRef.current;
    setPreview(null);
    setPreviewError('');
    setPreviewLoading(true);
    setPreviewShouldPrint(printAfterLoad);
    try {
      const response = await api.get(`/documents/download/${encodeURIComponent(documentId)}`, {
        headers: getTenantHeaders(branchSlug),
        responseType: 'blob',
        withCredentials: true,
      });
      if (requestId !== previewRequestRef.current) return;
      const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
      setPreview({ url: URL.createObjectURL(blob), name, mimeType: blob.type || '' });
    } catch (error) {
      if (requestId !== previewRequestRef.current) return;
      console.error('Unable to preview court-order document:', error);
      setPreviewShouldPrint(false);
      setPreviewError(error.response?.status === 404
        ? 'The document file could not be found on the server.'
        : 'Could not load this document. Please try again.');
    } finally {
      if (requestId === previewRequestRef.current) setPreviewLoading(false);
    }
  };

  const handleDeleteDocument = async (documentId, name) => {
    if (!documentId || saving) return;
    const confirmed = window.confirm(
      `Permanently delete "${name || 'this court-order document'}"? The hold and its activity history will remain.`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      const deleteResponse = await api.delete(`/documents/court-order/${encodeURIComponent(documentId)}`, {
        params: { deceasedId: String(deceasedId) },
        headers: getTenantHeaders(branchSlug),
        withCredentials: true,
      });
      if (!deleteResponse.data?.success) throw new Error(deleteResponse.data?.message || 'Unable to delete court-order document');
      const response = await api.get(ENDPOINTS.DECEASED.COURT_ORDER_HOLD(deceasedId), {
        headers: getTenantHeaders(branchSlug),
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Document deleted, but hold history could not be refreshed');
      setRecord(response.data.data);
      previewRequestRef.current += 1;
      setPreview(null);
      onUpdated?.(response.data.data);
      showToast.success('Court-order document deleted; hold history retained');
    } catch (error) {
      console.error('Error deleting court-order document:', error);
      if (error.response?.data?.referencesCleared) {
        try {
          const response = await api.get(ENDPOINTS.DECEASED.COURT_ORDER_HOLD(deceasedId), {
            headers: getTenantHeaders(branchSlug),
          });
          if (response.data?.success) {
            setRecord(response.data.data);
            setPreview(null);
            onUpdated?.(response.data.data);
          }
        } catch (refreshError) {
          console.error('Unable to refresh court-order history after file cleanup failure:', refreshError);
        }
      }
      showToast.error(error.response?.data?.message || error.message || 'Unable to delete court-order document');
    } finally {
      setSaving(false);
    }
  };

  const renderDocumentActions = (documentId, name) => (
    <FileActions>
      <InlineButton type="button" disabled={saving} onClick={() => handleOpenDocument(documentId, name)}>
        View
      </InlineButton>
      <InlineButton
        type="button"
        disabled={saving}
        onClick={() => handleOpenDocument(documentId, name, true)}
      >
        Print
      </InlineButton>
      <InlineButton
        type="button"
        $danger
        disabled={saving}
        onClick={() => handleDeleteDocument(documentId, name)}
      >
        Delete
      </InlineButton>
    </FileActions>
  );

  const isOnHold = Boolean(record?.isOnHold);
  const placedTimestamp = timestampParts(record?.placedAt);
  const liftedTimestamp = timestampParts(record?.liftedAt);
  const deceasedName = deceased?.full_name || deceased?.name || 'Deceased record';
  const admissionNumber = deceased?.admission_number || deceased?.admission_no || deceasedId;

  return (
    <>
      <Scrim onClick={() => { if (!saving) onClose(); }} />
      <Panel role="dialog" aria-modal="true" aria-labelledby="court-hold-title">
        <PanelHead>
          <div>
            <HeadingGroup>
              <HeadIcon><Shield size={20} /></HeadIcon>
              <PanelTitle id="court-hold-title">{isOnHold ? 'Court Order Hold' : 'Court Order / On Hold'}</PanelTitle>
            </HeadingGroup>
            <PanelSubtitle>{admissionNumber} · Record hold and release restriction</PanelSubtitle>
          </div>
          <CloseButton type="button" onClick={onClose} disabled={saving} aria-label="Close">
            <X size={14} />
          </CloseButton>
        </PanelHead>

        <PanelBody>
          <Strip>
            <Avatar>{String(deceasedName).trim().charAt(0).toUpperCase() || 'D'}</Avatar>
            <div>
              <StripName>{deceasedName}</StripName>
              <StripMeta>Admitted {deceased?.date_admitted ? formatTimestamp(deceased.date_admitted).split(',')[0] : '—'} · Admission {admissionNumber}</StripMeta>
            </div>
          </Strip>

          {loadingStatus && <EmptyState>Checking court-order hold status…</EmptyState>}
          {!loadingStatus && !record && (
            <StatusBanner $active>
              <Shield size={16} />
              <StatusCopy>
                <strong>Unable to verify hold status</strong>
                <span>Close this panel and try again. No change has been made.</span>
              </StatusCopy>
            </StatusBanner>
          )}

          {!loadingStatus && record && (
            <>
              <StatusBanner $active={isOnHold}>
                <Shield size={16} />
                <StatusCopy>
                  <strong>{isOnHold ? 'ON HOLD · RELEASE IS BLOCKED' : 'NOT CURRENTLY ON HOLD'}</strong>
                  <span>{isOnHold
                    ? 'A court order is active for this record. Release attempts are rejected by the server.'
                    : 'Place this record on hold to prevent its release under a court order.'}</span>
                </StatusCopy>
              </StatusBanner>

              {isOnHold ? (
                <Section>
                  <SectionLabel><FileText size={13} /> Active court order</SectionLabel>
                  <InfoGrid>
                    <InfoCard>
                      <InfoLabel><User size={12} /> Held by</InfoLabel>
                      <InfoValue>{record.placedBy || 'User not recorded'}</InfoValue>
                    </InfoCard>
                    <InfoCard>
                      <InfoLabel><Calendar size={12} /> Hold date</InfoLabel>
                      <InfoValue>{placedTimestamp.date}</InfoValue>
                    </InfoCard>
                    <InfoCard>
                      <InfoLabel><Clock size={12} /> Hold time</InfoLabel>
                      <InfoValue>{placedTimestamp.time}</InfoValue>
                    </InfoCard>
                    <InfoCard>
                      <InfoLabel><FileText size={12} /> Court-order document (required)</InfoLabel>
                      {record.courtOrderDocumentId ? (
                        <InfoValue>
                          {record.courtOrderDocumentName || 'Court-order document'}
                          {renderDocumentActions(record.courtOrderDocumentId, record.courtOrderDocumentName)}
                        </InfoValue>
                      ) : (
                        <InfoValue>
                          {record.courtOrderDocumentName || 'Required document not recorded'}
                          {record.courtOrderDocumentName && <span> · attachment deleted</span>}
                        </InfoValue>
                      )}
                    </InfoCard>
                  </InfoGrid>
                  <FileActions>
                    <UploadButton $disabled={saving}>
                      {saving ? 'Uploading…' : 'Upload replacement'}
                      <UploadInput
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.bmp,.doc,.docx"
                        disabled={saving}
                        onChange={handleReplacementUpload}
                      />
                    </UploadButton>
                  </FileActions>
                  {record.notes && <NotesCard><strong>Notes</strong><br />{record.notes}</NotesCard>}
                </Section>
              ) : (
                <>
                  {record.placedAt && (
                    <Section>
                      <SectionLabel><Clock size={13} /> Previous hold record</SectionLabel>
                      <InfoGrid>
                        <InfoCard>
                          <InfoLabel><User size={12} /> Previously placed by</InfoLabel>
                          <InfoValue>{record.placedBy || 'User not recorded'}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><Calendar size={12} /> Hold date</InfoLabel>
                          <InfoValue>{placedTimestamp.date}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><Clock size={12} /> Hold time</InfoLabel>
                          <InfoValue>{placedTimestamp.time}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><User size={12} /> Lifted by</InfoLabel>
                          <InfoValue>{record.liftedBy || 'Not recorded'}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><Calendar size={12} /> Lift date</InfoLabel>
                          <InfoValue>{liftedTimestamp.date}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><Clock size={12} /> Lift time</InfoLabel>
                          <InfoValue>{liftedTimestamp.time}</InfoValue>
                        </InfoCard>
                        <InfoCard>
                          <InfoLabel><FileText size={12} /> Order reference</InfoLabel>
                          <InfoValue>{record.courtOrderReference || 'Not provided'}</InfoValue>
                        </InfoCard>
                      </InfoGrid>
                      {record.notes && <NotesCard><strong>Notes</strong><br />{record.notes}</NotesCard>}
                    </Section>
                  )}

                  <form id="court-order-hold-form" onSubmit={handleSubmit}>
                    <Section>
                      <SectionLabel><FileText size={13} /> Court-order details</SectionLabel>
                      <Field>
                        Court order document <Optional>(required)</Optional>
                        <Input
                          type="file"
                          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                          required
                          onChange={(event) => {
                            setCourtOrderFile(event.target.files?.[0] || null);
                            setUploadedCourtOrder(null);
                          }}
                        />
                      </Field>
                      {uploadedCourtOrder && (
                        <EmptyState>
                          {uploadedCourtOrder.original_name || courtOrderFile?.name} uploaded and ready to attach.
                        </EmptyState>
                      )}
                      <Field>
                        Order reference <Optional>(optional)</Optional>
                        <Input
                          maxLength={255}
                          value={courtOrderReference}
                          onChange={(event) => setCourtOrderReference(event.target.value)}
                          placeholder="Enter order or case reference"
                        />
                      </Field>
                      <Field>
                        Notes <Optional>(optional)</Optional>
                        <TextArea
                          maxLength={5000}
                          value={notes}
                          onChange={(event) => setNotes(event.target.value)}
                          placeholder="Add relevant instructions or context"
                        />
                      </Field>
                    </Section>
                  </form>
                </>
              )}

              {record.history?.length > 0 && (
                <Section>
                  <SectionLabel><Clock size={13} /> Hold activity</SectionLabel>
                  <HistoryList>
                    {record.history.map((event, index) => {
                      const lifted = event.eventType === 'lifted';
                      const documentUpdated = event.eventType === 'document_updated';
                      return (
                        <HistoryItem key={`${event.eventType}-${event.occurredAt}-${index}`} $lifted={lifted}>
                          <HistoryTitle>
                            <span>{lifted ? 'Hold lifted' : documentUpdated ? 'Court-order document replaced' : 'Hold placed'}</span>
                            <span>{formatTimestamp(event.occurredAt)}</span>
                          </HistoryTitle>
                          <HistoryMeta>
                            <strong>{lifted ? 'Lifted by' : documentUpdated ? 'Updated by' : 'Placed by'}:</strong> {event.actedBy || 'User not recorded'}
                            {event.courtOrderReference && <><br /><strong>Order reference:</strong> {event.courtOrderReference}</>}
                            {event.courtOrderDocumentName && (
                              <><br /><strong>Court-order document:</strong> {event.courtOrderDocumentName}</>
                            )}
                            {event.notes && <><br /><strong>Notes:</strong> {event.notes}</>}
                          </HistoryMeta>
                          {event.courtOrderDocumentId && renderDocumentActions(
                            event.courtOrderDocumentId,
                            event.courtOrderDocumentName
                          )}
                        </HistoryItem>
                      );
                    })}
                  </HistoryList>
                </Section>
              )}
            </>
          )}
        </PanelBody>

        <Footer>
          <Button type="button" onClick={onClose} disabled={saving}>Close</Button>
          {record && (
            <Button
              type={isOnHold ? 'button' : 'submit'}
              form={isOnHold ? undefined : 'court-order-hold-form'}
              $danger={isOnHold}
              $primary={!isOnHold}
              disabled={loadingStatus || saving}
              onClick={isOnHold ? handleSubmit : undefined}
            >
              {saving ? 'Saving…' : isOnHold ? 'Unhold Court Order' : 'Place On Hold'}
            </Button>
          )}
        </Footer>
      </Panel>
      {(previewLoading || previewError || preview) && (
        <PreviewOverlay onClick={() => {
          previewRequestRef.current += 1;
          setPreview(null);
          setPreviewError('');
          setPreviewLoading(false);
          setPreviewShouldPrint(false);
        }}>
          <PreviewPanel role="dialog" aria-modal="true" aria-label="Court-order document preview" onClick={(event) => event.stopPropagation()}>
            <PreviewHeader>
              <span>{preview?.name || 'Court-order document'}</span>
              <FileActions>
                {preview && (
                  <InlineButton type="button" onClick={() => previewFrameRef.current?.contentWindow?.print()}>
                    Print
                  </InlineButton>
                )}
                <InlineButton
                  type="button"
                  onClick={() => {
                    previewRequestRef.current += 1;
                    setPreview(null);
                    setPreviewError('');
                    setPreviewLoading(false);
                    setPreviewShouldPrint(false);
                  }}
                >
                  Close
                </InlineButton>
              </FileActions>
            </PreviewHeader>
            {previewLoading ? (
              <EmptyState>Loading document…</EmptyState>
            ) : previewError ? (
              <EmptyState role="alert">{previewError}</EmptyState>
            ) : preview && (
              <PreviewFrame
                ref={previewFrameRef}
                title={preview.name}
                src={preview.url}
                onLoad={() => {
                  if (previewShouldPrint) {
                    setPreviewShouldPrint(false);
                    window.setTimeout(() => previewFrameRef.current?.contentWindow?.print(), 100);
                  }
                }}
              />
            )}
          </PreviewPanel>
        </PreviewOverlay>
      )}
    </>
  );
};

export default CourtOrderHoldModal;
