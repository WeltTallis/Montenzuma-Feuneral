import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import api from '../../../api/axios';
import { ENDPOINTS } from '../../../api/endpoints';

const Backdrop = styled.div`
  position: fixed; inset: 0; z-index: 12000; display: flex; justify-content: flex-end;
  background: rgba(15, 23, 42, .28);
`;
const Dialog = styled.div`
  width: min(100%, 620px); height: 100vh; max-height: 100vh; overflow-y: auto;
  background: #fff; border-radius: 0; box-shadow: -24px 0 70px rgba(15,23,42,.18);
  padding: 28px; animation: custody-panel-in .25s ease-out;
  @keyframes custody-panel-in { from { transform: translateX(30px); opacity: .7; } to { transform: translateX(0); opacity: 1; } }
  @media (max-width: 640px) { width: 100%; padding: 22px 18px; }
`;
const Header = styled.div`
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
  h2 { margin: 0; color: #173b35; font-size: 21px; }
  p { margin: 6px 0 0; color: #64748b; font-size: 13px; }
`;
const Close = styled.button`
  border: 0; background: #f1f5f3; color: #334155; border-radius: 8px;
  width: 34px; height: 34px; cursor: pointer; font-size: 19px;
`;
const Section = styled.section`
  margin-top: 22px; padding: 16px; background: #fff; border: 1px solid #e2e9e6;
  border-radius: 10px;
  h3 { margin: 0 0 12px; color: #173b35; font-size: 14px; }
`;
const Facts = styled.div`
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
  @media (max-width: 520px) { grid-template-columns: 1fr; }
`;
const Fact = styled.div`
  min-width: 0; span { display: block; color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
  strong { display: block; margin-top: 3px; color: #1e293b; font-size: 14px; overflow-wrap: anywhere; }
`;
const FormGrid = styled.div`
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
  @media (max-width: 520px) { grid-template-columns: 1fr; }
`;
const Field = styled.label`
  display: grid; gap: 5px; color: #475569; font-size: 12px; font-weight: 700;
  input, textarea { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 11px; color: #1e293b; font: inherit; font-weight: 400; outline: none; }
  input:focus, textarea:focus { border-color: #376c5e; box-shadow: 0 0 0 3px rgba(55,108,94,.12); }
  textarea { min-height: 74px; resize: vertical; }
`;
const Wide = styled.div`grid-column: 1 / -1;`;
const Note = styled.div`
  margin-top: 12px; color: #8a5a12; background: #fff8e8; border: 1px solid #f2dfb4;
  border-radius: 8px; padding: 10px 12px; font-size: 12px; line-height: 1.45;
`;
const Error = styled.p`color: #b91c1c; font-size: 13px; margin: 12px 0 0;`;
const Footer = styled.div`
  display: flex; justify-content: flex-end; gap: 9px; margin-top: 20px;
  button { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; background: #fff; color: #334155; font-weight: 700; cursor: pointer; }
  button:last-child { border-color: #173b35; background: #173b35; color: #fff; }
  button:disabled { opacity: .55; cursor: wait; }
`;

const display = (value) => value === null || value === undefined || String(value).trim() === '' ? 'Not recorded' : value;

export default function CustodyModal({ deceased, deceasedId, onClose, onSaved }) {
  const [form, setForm] = useState({
    authorized_collector_name: '', authorized_collector_phone: '', authorized_collector_id: '',
    authorized_collector_relationship: '', authorized_collector_notes: '',
  });
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({
      authorized_collector_name: deceased?.authorized_collector_name || '',
      authorized_collector_phone: deceased?.authorized_collector_phone || '',
      authorized_collector_id: deceased?.authorized_collector_id || '',
      authorized_collector_relationship: deceased?.authorized_collector_relationship || '',
      authorized_collector_notes: deceased?.authorized_collector_notes || '',
    });
    setEditing(!deceased?.authorized_collector_name);
  // Do not rehydrate from every parent refresh. The profile object can be
  // replaced while the save request is still settling, which used to reset
  // the user's freshly entered values back to stale data. Rehydrate only when
  // the custody panel is opened for a different deceased record.
  }, [deceasedId]);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const save = async (event) => {
    event.preventDefault();
    if (!form.authorized_collector_name.trim()) return setError('Enter the authorised collector’s full name.');
    if (!form.authorized_collector_phone.trim()) return setError('Enter a phone number for the authorised collector.');
    setSaving(true);
    setError('');
    try {
      const savedForm = {
        authorized_collector_name: form.authorized_collector_name.trim(),
        authorized_collector_phone: form.authorized_collector_phone.trim(),
        authorized_collector_id: form.authorized_collector_id.trim(),
        authorized_collector_relationship: form.authorized_collector_relationship.trim(),
        authorized_collector_notes: form.authorized_collector_notes.trim(),
      };
      await api.put(ENDPOINTS.DECEASED.UPDATE(deceasedId), savedForm);
      setForm(savedForm);
      onSaved?.(savedForm);
      setEditing(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save the authorised collector. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Backdrop onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <Dialog role="dialog" aria-modal="true" aria-labelledby="custody-title">
        <Header>
          <div>
            <h2 id="custody-title">Deceased custody</h2>
            <p>{deceased?.full_name || deceased?.name || 'Deceased profile'} · {deceased?.admission_number || deceased?.admission_no || deceasedId}</p>
          </div>
          <Close type="button" onClick={onClose} aria-label="Close custody details">×</Close>
        </Header>

        <Section>
          <h3>Arrival at the funeral home</h3>
          <Facts>
            <Fact><span>Received from</span><strong>{display(deceased?.received_from)}</strong></Fact>
            <Fact><span>Received by</span><strong>{display(deceased?.receiving_officer || deceased?.admitted_by)}</strong></Fact>
            <Fact><span>Person who brought the body</span><strong>{display(deceased?.contact_person)}</strong></Fact>
            <Fact><span>Contact number</span><strong>{display(deceased?.phone_number || deceased?.tel_number || deceased?.tell_no)}</strong></Fact>
            <Fact><span>Date received</span><strong>{display(deceased?.date_admitted || deceased?.created_at)}</strong></Fact>
          </Facts>
        </Section>

        <Section>
          <h3>Person authorised to collect the body</h3>
          {!editing && form.authorized_collector_name ? (
            <>
              <Facts>
                <Fact><span>Authorised person</span><strong>{display(form.authorized_collector_name)}</strong></Fact>
                <Fact><span>Phone</span><strong>{display(form.authorized_collector_phone)}</strong></Fact>
                <Fact><span>ID / passport</span><strong>{display(form.authorized_collector_id)}</strong></Fact>
                <Fact><span>Relationship / authority</span><strong>{display(form.authorized_collector_relationship)}</strong></Fact>
                {form.authorized_collector_notes && <Fact><span>Notes</span><strong>{form.authorized_collector_notes}</strong></Fact>}
              </Facts>
              <Footer><button type="button" onClick={() => setEditing(true)}>Edit / replace collector</button></Footer>
            </>
          ) : (
            <form onSubmit={save}>
              <FormGrid>
                <Field>Full name *<input name="authorized_collector_name" value={form.authorized_collector_name} onChange={change} autoComplete="name" required /></Field>
                <Field>Phone number *<input name="authorized_collector_phone" value={form.authorized_collector_phone} onChange={change} autoComplete="tel" required /></Field>
                <Field>ID / passport number<input name="authorized_collector_id" value={form.authorized_collector_id} onChange={change} /></Field>
                <Field>Relationship / authority<input name="authorized_collector_relationship" value={form.authorized_collector_relationship} onChange={change} placeholder="e.g. daughter, executor" /></Field>
                <Wide><Field>Authorisation notes<textarea name="authorized_collector_notes" value={form.authorized_collector_notes} onChange={change} placeholder="Record the authorisation or documents checked." /></Field></Wide>
              </FormGrid>
              {error && <Error role="alert">{error}</Error>}
              <Footer>
                {deceased?.authorized_collector_name && <button type="button" onClick={() => { setEditing(false); setError(''); }}>Cancel</button>}
                <button type="submit" disabled={saving}>{saving ? 'Saving…' : deceased?.authorized_collector_name ? 'Save changes' : 'Add authorised collector'}</button>
              </Footer>
            </form>
          )}
        </Section>
      </Dialog>
    </Backdrop>
  );
}
