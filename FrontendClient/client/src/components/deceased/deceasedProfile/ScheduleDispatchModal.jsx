import React, { useEffect, useState } from 'react';
import styled from 'styled-components';

const Overlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background-color: white;
  border-radius: 8px;
  padding: 24px;
  width: 100%;
  max-width: 400px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
`;

const CloseBtn = styled.button`
  padding: 10px 20px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background-color: white;
  cursor: pointer;
`;

const ScheduleBtn = styled.button`
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  background-color: ${(p) => (p.$disabled ? '#cbd5e1' : '#2563eb')};
  color: white;
  font-weight: 600;
  cursor: pointer;
  opacity: ${(p) => (p.$disabled ? 0.6 : 1)};
`;

const ScheduledBanner = styled.div`
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 14px; margin-bottom: 18px; border: 1px solid #bbf7d0;
  border-radius: 6px; background: #f0fdf4; color: #166534;
`;

const ScheduledBannerText = styled.div`
  display: flex; align-items: center; gap: 9px; min-width: 0;
  strong { display: block; font-size: 13px; }
  span { display: block; margin-top: 2px; font-size: 12px; color: #15803d; }
`;

const EditScheduleButton = styled.button`
  flex: none; padding: 5px 9px; border: 1px solid #86efac; border-radius: 4px;
  background: #fff; color: #166534; font-size: 11px; font-weight: 700; cursor: pointer;
  &:hover { background: #dcfce7; }
`;

const ScheduleDispatchModal = ({ deceasedId, initialDate = '', initialScheduledBy = '', onClose, onSchedule }) => {
  const normalizedInitialDate = String(initialDate || '').slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(normalizedInitialDate);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const year = today.getFullYear();
  const minDate = `${year}-${month}-${day}`;
  const formattedInitialDate = normalizedInitialDate
    ? new Date(`${normalizedInitialDate}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
  const scheduledBy = String(initialScheduledBy || '').trim();

  useEffect(() => {
    setSelectedDate(String(initialDate || '').slice(0, 10));
  }, [initialDate]);

  const handleSubmit = async () => {
    if (!selectedDate) {
      alert('Please select a dispatch date');
      return;
    }
    setLoading(true);
    try {
      const scheduled = await onSchedule(selectedDate, notes);
      if (scheduled !== false) onClose();
    } catch (error) {
      console.error('Error scheduling dispatch:', error);
      alert('Failed to schedule dispatch. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Overlay onClick={onClose}>
      <ModalContent onClick={(e) => e.stopPropagation()}>
        <h2 style={{ marginTop: 0, color: '#1a1a1a', fontSize: '18px', fontWeight: '600' }}>
          Schedule Dispatch
        </h2>
        {formattedInitialDate && (
          <ScheduledBanner>
            <ScheduledBannerText>
              <span style={{ fontSize: 18, lineHeight: 1 }}>✓</span>
              <div><strong>Dispatch scheduled</strong><span>{formattedInitialDate}</span>{scheduledBy && <span>Scheduled by: {scheduledBy}</span>}</div>
            </ScheduledBannerText>
            <EditScheduleButton type="button" onClick={() => document.getElementById('dispatch-date')?.focus()}>Edit</EditScheduleButton>
          </ScheduledBanner>
        )}
        <p style={{ color: '#666', marginBottom: '20px' }}>
          Select a date when the body will be transported
        </p>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#333' }}>
            Dispatch Date *
          </label>
          <input
            id="dispatch-date"
            type="date"
            value={selectedDate}
            min={minDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#333' }}>
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional details (e.g., family contact, specific instructions)"
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px',
              height: '80px',
              resize: 'vertical',
              marginTop: '4px',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <CloseBtn onClick={onClose}>Cancel</CloseBtn>
          <ScheduleBtn onClick={handleSubmit} $disabled={!selectedDate || loading}>
            {loading ? 'Scheduling...' : 'Schedule Dispatch'}
          </ScheduleBtn>
        </div>
      </ModalContent>
    </Overlay>
  );
};

export default ScheduleDispatchModal;
