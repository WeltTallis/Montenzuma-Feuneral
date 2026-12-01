import React, { useState, useRef, useEffect } from 'react';
import styled from 'styled-components';
import { C, formatDate } from './theme';
import RouteOptimizer from '../../hearse/RouteOptimizer';
import api from '../../../api/axios';
import { notify } from '../../../utils/notify';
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
  
  /* Default style: Half underline */
  width: fit-content;
  padding-bottom: 4px;
  border-bottom: 2px solid ${C.black};
  color: ${C.black};
  
  span { 
    opacity: 0.5; 
    font-size: 10px; 
  }
  
  ${p => p.$mt0 && 'margin-top: 0;'}

  /* Primary style: Solid black background bar */
  ${p => p.$primary && `
    background: ${C.black};
    color: white;
    padding: 8px 16px;
    border-radius: 2px;
    border-bottom: none;
    width: 100%;
  `}
`;

const Btn = styled.button`
  padding: 8px 16px; 
  border-radius: 4px; 
  font-weight: 600; 
  font-size: 13px;
  cursor: pointer; 
  border: 1px solid ${C.border || '#e0e0e0'}; 
  background: white; 
  color: ${C.dark || '#1a1a1a'};
  transition: 0.15s; 
  display: inline-flex; 
  align-items: center; 
  justify-content: center; 
  gap: 6px;
  font-family: 'Source Sans 3', sans-serif;
  
  &:hover { 
    background: ${C.bgField || '#f7f7f5'}; 
    border-color: ${C.gray || '#777777'}; 
  }
  
  ${p => p.$primary && `
    background: ${C.black}; 
    color: white; 
    border-color: ${C.black};
    &:hover { 
      background: #333; 
      border-color: #333;
    }
  `}
  
  ${p => p.$sm && `padding: 6px 12px; font-size: 12px;`}
`;

const DataTable = styled.table`
  width: 100%;
  min-width: 620px;
  border-collapse: collapse;
  
  th { 
    text-align: left; 
    font-size: 11px; 
    text-transform: uppercase; 
    color: ${C.gray}; 
    padding: 12px 8px; 
    border-bottom: 2px solid ${C.borderLight || '#e0e0e0'}; 
    white-space: nowrap; 
  }
  
  td { 
    padding: 12px 8px; 
    font-size: 13px; 
    border-bottom: 1px solid ${C.borderLight || '#e0e0e0'}; 
    vertical-align: middle; 
  }
  
  tbody tr:last-child td {
    border-bottom: none;
  }
  
  /* Long file names would otherwise stretch the table far past the viewport. */
  td { overflow-wrap: anywhere; }
  
  @media (max-width: 640px) {
    min-width: 520px;
    th, td { padding: 10px 6px; font-size: 12px; }
  }
`;

const TableScroll = styled.div`
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  border: 1px solid ${C.borderLight || '#e0e0e0'};
  border-radius: 6px;
`;

const PreviewOverlay = styled.div`
  position: fixed; inset: 0; z-index: 1200; background: rgba(15, 23, 42, 0.72);
  display: flex; align-items: center; justify-content: center; padding: 20px;
`;
const PreviewPanel = styled.div`
  width: min(1000px, 96vw); height: min(85vh, 900px); background: #fff;
  border-radius: 8px; display: flex; flex-direction: column; overflow: hidden;
`;
const PreviewHeader = styled.div`
  display: flex; justify-content: space-between; align-items: center; gap: 12px;
  padding: 12px 16px; border-bottom: 1px solid ${C.borderLight || '#e5e7eb'};
  font-weight: 600; overflow-wrap: anywhere;
`;

const StatusTag = styled.span`
  display: inline-flex; 
  align-items: center; 
  gap: 6px; 
  padding: 4px 10px;
  border-radius: 4px; 
  font-size: 11px; 
  font-weight: 700;
  background: ${p => p.$info ? C.infoBg : C.bgField};
  color: ${p => p.$info ? C.info : C.gray};
  border: 1px solid ${p => p.$info ? '#bfdbfe' : C.borderLight};
`;

const DocumentsTab = ({ documents, deceasedId, branchSlug, refreshVersion = 0 }) => {
  const [showRouteOptimizer, setShowRouteOptimizer] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [localDocs, setLocalDocs] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  // Documents live in the shared uploads folder (<upload>/<slug>/documents/<deceasedId>)
  // and are served back by the documents-service — fetch the real list ourselves so
  // freshly-uploaded files always appear (the parent's `deceased.documents` is often absent).
  useEffect(() => {
    if (!deceasedId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/documents/${deceasedId}`, { headers: getTenantHeaders(branchSlug), withCredentials: true });
        if (!cancelled) {
          const list = res.data?.files || res.data?.data || [];
          setLocalDocs(Array.isArray(list) ? list : []);
        }
      } catch (e) { /* keep whatever the parent passed */ }
    })();
    return () => { cancelled = true; };
  }, [branchSlug, deceasedId, refreshVersion]);

  const normalizeDocument = (doc = {}) => {
    const documentId = doc.document_id ?? doc.documentId ?? doc.id ?? null;
    const name = doc.original_name || doc.originalName || doc.name || doc.file_name || doc.fileName || doc.stored_name || doc.storedName || `Document-${documentId || 'record'}`;
    const type = doc.category || doc.mime_type || doc.mimeType || doc.type || 'General';
    const uploadedAt = doc.uploaded_at || doc.uploadedAt || doc.created_at || doc.createdAt || null;

    return {
      ...doc,
      documentId,
      originalName: name,
      category: type,
      mimeType: doc.mime_type || doc.mimeType || doc.type || type,
      uploadedAt,
      uploaded_at: uploadedAt,
    };
  };

  const docs = (localDocs ?? (Array.isArray(documents) ? documents : [])).map(normalizeDocument);

  const handleUploadDocument = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !deceasedId) {
      notify.error('Upload failed', 'Missing file or deceased ID');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);

      // IMPORTANT: Content-Type must be explicitly null so the browser sets the
      // multipart/form-data header WITH the correct boundary. The global api
      // instance defaults to application/json which would otherwise override the
      // browser's automatic Content-Type and break multer parsing on the backend.
      const headers = {
        'Content-Type': null,
        'x-tenant-slug': branchSlug || localStorage.getItem('tenantSlug') || localStorage.getItem('tenant_slug') || '',
        ...(branchSlug ? { 'x-branch-slug': branchSlug, 'x-branch-db': branchSlug } : {}),
      };
      // Only add auth headers if available (don't spread getTenantHeaders to avoid
      // inheriting the application/json Content-Type from the api instance)
      try {
        const token = localStorage.getItem('accessToken') || localStorage.getItem('authToken');
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const slug = branchSlug || localStorage.getItem('tenantSlug');
        if (slug) headers['x-tenant-slug'] = slug;
      } catch (e) { /* localStorage may not be available */ }

      formData.append('deceasedId', String(deceasedId));

      let response;
      try {
        response = await api.post('/documents/upload', formData, {
          headers,
          withCredentials: true
        });
      } catch (uploadError) {
        if (uploadError.response?.status !== 404) throw uploadError;
        response = await api.post(`/documents/upload/${String(deceasedId)}`, formData, { headers, withCredentials: true });
      }

      if (response.data?.success || response.data?.document) {
        notify.success('Document uploaded', response.data?.message || 'Document uploaded successfully');
        const refreshed = await api.get(`/documents/${deceasedId}`, { headers: getTenantHeaders(branchSlug), withCredentials: true });
        const list = refreshed.data?.files || refreshed.data?.data || [];
        setLocalDocs(Array.isArray(list) ? list : []);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        notify.error('Upload failed', response.data?.message || 'Failed to upload document');
      }
    } catch (error) {
      console.error('Error uploading document:', error);
      const status = error.response?.status;
      const msg = error.response?.data?.message;
      let title = 'Upload failed';
      let detail = 'Failed to upload document. Please try again later.';
      if (status === 400) {
        detail = msg || 'Invalid file type. Only PDFs, images, and Word documents are allowed.';
      } else if (status === 413) {
        detail = 'File is too large (max 50MB).';
      } else if (status === 404) {
        detail = msg || 'Document upload endpoint or deceased record was not found.';
      } else if (msg) {
        detail = msg;
      }
      notify.error(title, detail);
    } finally {
      setIsUploading(false);
    }
  };

  const triggerFileUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Preview in-place. The old standalone reader URL was not present in public,
  // so the SPA fallback redirected staff to the deceased list instead.
  const openDocumentViewer = async (doc) => {
    const normalized = normalizeDocument(doc);
    const docId = normalized?.documentId ?? normalized?.document_id ?? normalized?.id;
    if (!docId) {
      notify.error('Unable to open document', 'This document is missing its document ID.');
      return;
    }
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const response = await api.get(`/documents/download/${encodeURIComponent(docId)}`, {
        headers: getTenantHeaders(branchSlug),
        responseType: 'blob',
        withCredentials: true,
      });
      const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
      const url = URL.createObjectURL(blob);
      setPreview({ url, name: normalized.originalName, mimeType: blob.type || normalized.mimeType || '' });
    } catch (error) {
      console.error('Unable to preview document:', error);
      setPreviewError(error.response?.status === 404
        ? 'The document file could not be found on the server.'
        : 'Could not load this document. Please try again.');
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <>
      {showRouteOptimizer && <RouteOptimizer onClose={() => setShowRouteOptimizer(false)} />}

      <div style={{ display: 'flex', gap: '12px', marginBottom: '32px', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            onChange={handleUploadDocument}
            disabled={isUploading}
            style={{ display: 'none' }}
          />
          <Btn
            type="button"
            $primary
            onClick={triggerFileUpload}
            disabled={isUploading}
            style={{ cursor: 'pointer' }}
          >
            {isUploading ? 'Uploading...' : '+ Upload Document'}
          </Btn>
        </div>
        <div style={{ fontSize: '12px', color: '#777777', fontWeight: 500 }}>
          {docs.length} document{docs.length !== 1 ? 's' : ''} uploaded
        </div>
      </div>

      {/* Keep wide document columns readable without widening the mobile page. */}
      <TableScroll>
        <DataTable>
          <thead>
            <tr>
              <th>Document Name</th>
              <th>Type</th>
              <th>Uploaded Date</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 ? (
              <tr><td colSpan={4} style={{ textAlign: 'center', color: C.gray, padding: '24px 0' }}>No documents uploaded</td></tr>
            ) : docs.map((doc, i) => {
              const uploadDate = doc.uploadedAt || doc.uploaded_at || doc.created_at || doc.createdAt;
              return (
              <tr key={doc.documentId ?? doc.document_id ?? i}>
                <td style={{ fontWeight: 600 }}>{doc.originalName || `Document-${doc.documentId || 'record'}`}</td>
                <td><StatusTag $info>{doc.category || doc.mimeType || 'General'}</StatusTag></td>
                <td>{uploadDate ? formatDate(uploadDate) : '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <Btn
                    type="button"
                    $sm
                    onClick={() => openDocumentViewer(doc)}
                    title="Open document preview in a new page"
                  >
                    <i className="far fa-images" style={{ marginRight: 5, fontSize: 11 }} /> View
                  </Btn>
                </td>
              </tr>
            );
            })}
          </tbody>
        </DataTable>
      </TableScroll>

      {(previewLoading || previewError || preview) && (
        <PreviewOverlay onClick={() => { setPreview(null); setPreviewError(''); }}>
          <PreviewPanel role="dialog" aria-modal="true" aria-label="Document preview" onClick={(event) => event.stopPropagation()}>
            <PreviewHeader>
              <span>{preview?.name || 'Document preview'}</span>
              <button type="button" onClick={() => { setPreview(null); setPreviewError(''); }} aria-label="Close preview">Close</button>
            </PreviewHeader>
            {previewLoading ? (
              <div style={{ padding: 24, textAlign: 'center' }}>Loading document…</div>
            ) : previewError ? (
              <div role="alert" style={{ padding: 24, color: '#b91c1c' }}>{previewError}</div>
            ) : preview && preview.mimeType.startsWith('image/') ? (
              <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', placeItems: 'center', padding: 16 }}>
                <img src={preview.url} alt={preview.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
            ) : preview && (preview.mimeType === 'application/pdf' || preview.name?.toLowerCase().endsWith('.pdf')) ? (
              <iframe title={preview.name} src={preview.url} style={{ flex: 1, width: '100%', border: 0 }} />
            ) : preview ? (
              <div style={{ padding: 24 }}>
                Preview is not available for this file type.{' '}
                <a href={preview.url} download={preview.name}>Download {preview.name}</a>
              </div>
            ) : null}
          </PreviewPanel>
        </PreviewOverlay>
      )}
    </>
  );
};

export default DocumentsTab;
