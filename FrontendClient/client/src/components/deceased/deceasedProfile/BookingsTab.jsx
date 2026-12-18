import React, { useState, useEffect, useCallback, useRef } from 'react';
import { getTenantSlug, getAuthToken } from '../../../utils/globalAuth';
import { todayKey } from '../../../utils/dates/parseDates';
import styled, { css, keyframes } from 'styled-components';
import { C, formatDate } from './theme';
import env from '../../../utils/config/env';
import axios from 'axios';
import CoffinSelectionModal from '../../coffins/coffinselectModal';
import apiClient from '../../../api/axios';
import BookNewHearseModal from '../../hearse/BookNewHearseModal';
import { getBranches as getCachedBranches } from '../../../utils/globalAuth';
import FlowerBookingForm from '../../florists/FlowerBookingForm';


const fadeIn = keyframes`from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); }`;
const slideUp = keyframes`from { transform: translateY(16px) scale(0.97); opacity: 0; } to { transform: translateY(0) scale(1); opacity: 1; }`;
const toastIn = keyframes`from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); }`;
const toastOut = keyframes`to { opacity: 0; transform: translateX(30px); }`;

const displayText = (value) => {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const label = value.name ?? value.label ?? value.title ?? value.value;
    return typeof label === 'string' || typeof label === 'number' ? String(label) : '';
  }
  return '';
};

const errorText = (error, fallback) => {
  const responseMessage = error?.response?.data?.message;
  const candidate = responseMessage ?? error?.message ?? error;
  if (typeof candidate === 'string' || typeof candidate === 'number') return String(candidate);
  if (candidate && typeof candidate === 'object') {
    const nestedMessage = candidate.message ?? candidate.error ?? candidate.detail;
    if (typeof nestedMessage === 'string' || typeof nestedMessage === 'number') return String(nestedMessage);
  }
  return fallback;
};

const Wrapper = styled.div`
  font-family: 'Source Sans 3', -apple-system, sans-serif;
  color: #1a1a1a;
  position: relative;
`;

const NavBar = styled.div`
  display: flex;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 2px solid #f0f0f0;
  margin-bottom: 2rem;
  &::-webkit-scrollbar { display: none; }
`;

const NavTab = styled.button`
  padding: 1rem 0;
  margin-right: 2.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: ${p => p.$active ? '#0a0a0a' : '#888888'};
  cursor: pointer;
  border: none;
  border-bottom: 2px solid ${p => p.$active ? '#0a0a0a' : 'transparent'};
  margin-bottom: -2px;
  background: none;
  white-space: nowrap;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: inherit;
  &:hover { color: #1a1a1a; }
`;

const Btn = styled.button`
  padding: 8px 16px; border-radius: 4px; font-weight: 600; font-size: 13px;
  cursor: pointer; border: 1px solid #e0e0e0; background: white; color: #1a1a1a;
  transition: 0.15s; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  font-family: 'Source Sans 3', sans-serif;
  &:hover { background: #f7f7f5; border-color: #777777; }
  ${p => p.$primary && `background: #0a0a0a; color: white; border-color: #0a0a0a;
    &:hover { background: #333; border-color: #333; }`}
  ${p => p.$sm && `padding: 6px 12px; font-size: 12px;`}
  ${p => p.$danger && `background: transparent; color: #ef4444; border-color: #fecaca;
    &:hover { background: #fee2e2; border-color: #ef4444; }`}
`;

const Section = styled.div`
  display: ${p => p.$active ? 'block' : 'none'};
  animation: ${fadeIn} 0.3s ease;
`;

const SectionTitle = styled.h3`
  font-size: 1.3rem; font-weight: 800; color: #0a0a0a;
  margin: 0 0 1.5rem 0; padding-bottom: .75rem; border-bottom: 1px solid #ededed;
`;

const SectionHead = styled.div`
  font-size: 13px; font-weight: 800; letter-spacing: 0.08em;
  text-transform: uppercase; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 8px;
  width: fit-content; padding-bottom: 4px; border-bottom: 2px solid #0a0a0a; color: #0a0a0a;
  span { opacity: 0.5; font-size: 10px; }
`;

const DetailGrid = styled.div`
  display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem 2rem; margin-bottom: 2.5rem;
`;

const DetailItem = styled.div`
  display: flex; flex-direction: column; gap: 6px; min-width: 0;
`;

const DetailLabel = styled.span`
  font-size: 11px; font-weight: 800; letter-spacing: 0.1em;
  text-transform: uppercase; color: #888888;
`;

const DetailValue = styled.div`
  font-size: 16px; font-weight: 600; color: #0a0a0a; word-break: break-word;
  ${p => p.$muted && `color: #aaaaaa; font-weight: 400; font-style: italic; font-size: 13px;`}
`;

const Status = styled.span`
  display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px;
  border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  background: ${p => p.$variant === 'confirmed' ? 'rgba(39,174,96,0.12)' : p.$variant === 'scheduled' ? 'rgba(41,128,185,0.12)' : 'rgba(200,164,94,0.12)'};
  color: ${p => p.$variant === 'confirmed' ? '#059669' : p.$variant === 'scheduled' ? '#2563eb' : '#1a1a1a'};
`;

const StatusDot = styled.span`
  width: 6px; height: 6px; border-radius: 50%; display: inline-block;
  background: ${p => p.$variant === 'confirmed' ? '#059669' : p.$variant === 'scheduled' ? '#2563eb' : '#1a1a1a'};
`;

const ModuleCard = styled.div`
  padding: 1.25rem 0; display: flex; justify-content: space-between; align-items: center;
  gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid #f0f0f0;
  &:last-child { border-bottom: none; }
  ${p => p.$dashed && `border: 1px dashed #e0e0e0; background: #fafafa; padding: 1rem; border-radius: 4px; margin-top: 1rem;`}
  @media (max-width: 768px) { flex-direction: column; align-items: flex-start; }
`;

const HearseBookingCard = styled(ModuleCard)`
  display: block;
  padding: 1.25rem;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  margin-top: 1rem;
`;

const CoffinAssignmentCard = styled(ModuleCard)`
  display: block;
  padding: 1.5rem;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  background: #fff;
`;

const CoffinAssignmentTop = styled.div`
  display: flex; justify-content: space-between; align-items: flex-start;
  gap: 1rem; flex-wrap: wrap;
`;

const CoffinName = styled.h4`
  margin: 0; font-size: 1.45rem; line-height: 1.2; font-weight: 800; color: #0a0a0a;
`;

const CoffinDescription = styled.p`
  margin: .45rem 0 0; font-size: 1rem; color: #555; line-height: 1.5;
`;

const CoffinPrice = styled.div`
  margin-top: .85rem; font-size: 1.3rem; font-weight: 800; color: #0a0a0a;
`;

const CoffinFacts = styled.div`
  display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: .8rem 1.25rem; margin-top: 1.1rem; padding-top: 1rem;
  border-top: 1px solid #f0f0f0;
`;

const CoffinFact = styled.div`
  display: flex; flex-direction: column; gap: .2rem;
  span { font-size: .65rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #999; }
  strong { font-size: .9rem; color: #222; word-break: break-word; }
`;

const ClothingSummaryCard = styled.div`
  display: grid; grid-template-columns: minmax(150px, .7fr) 1fr 1fr 1fr;
  gap: 1rem; align-items: stretch; margin-bottom: 2rem; padding: 1.25rem;
  border: 1px solid #e5e5e5; border-radius: 8px; background: #fff;
  @media (max-width: 800px) { grid-template-columns: repeat(2, 1fr); }
  @media (max-width: 500px) { grid-template-columns: 1fr; }
`;

const ClothingSummaryItem = styled.div`
  min-width: 0; padding: .85rem 1rem; border-left: 1px solid #f0f0f0;
  &:first-child { border-left: 0; background: #fafafa; border-radius: 6px; }
  @media (max-width: 800px) { border-left: 0; border-top: 1px solid #f0f0f0; &:nth-child(-n+2) { border-top: 0; } }
`;

const ClothingTotal = styled.div`
  margin-top: .25rem; font-size: 2.2rem; line-height: 1; font-weight: 800; color: #0a0a0a;
`;

const DroppedItemCard = styled.div`
  display: grid; grid-template-columns: minmax(190px, .8fr) 1.5fr auto; gap: 1.25rem;
  align-items: start; padding: 1.25rem; margin-bottom: .85rem;
  border: 1px solid #e7e7e7; border-radius: 8px; background: #fff;
  transition: border-color .15s ease, box-shadow .15s ease;
  &:hover { border-color: #cfcfcf; box-shadow: 0 4px 14px rgba(0,0,0,.04); }
  @media (max-width: 700px) { grid-template-columns: 1fr; }
`;

const DroppedItemName = styled.div`
  display: flex; align-items: center; gap: .65rem; font-size: 1.05rem; font-weight: 800; color: #111;
  i { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: #f3f3f3; color: #333; }
`;

const DroppedItemCategory = styled.div`
  margin: .55rem 0 0 2.4rem; font-size: .7rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #999;
`;

const DroppedItemDetails = styled.div`
  display: grid; grid-template-columns: repeat(2, minmax(120px, 1fr)); gap: .7rem 1rem;
  @media (max-width: 500px) { grid-template-columns: 1fr; }
`;

const DroppedItemFact = styled.div`
  span { display: block; margin-bottom: .2rem; font-size: .65rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #999; }
  strong, em { display: block; font-size: .88rem; line-height: 1.45; color: #333; word-break: break-word; }
  em { color: #666; font-style: italic; }
`;

const HearseBookingTop = styled.div`
  display: flex; justify-content: space-between; align-items: flex-start;
  gap: 1rem; flex-wrap: wrap;
`;

const BookingNumber = styled.div`
  font-size: 1.25rem; font-weight: 800; letter-spacing: .02em; color: #0a0a0a;
  word-break: break-word;
`;

const BookingVehicle = styled.div`
  margin-top: .35rem; font-size: 1rem; font-weight: 700; color: #333;
`;

const BookingPlate = styled.span`
  display: inline-block; margin-left: .5rem; padding: .2rem .45rem;
  border: 1px solid #d9d9d9; border-radius: 4px; font-size: .75rem;
  letter-spacing: .08em; color: #555; background: #fafafa;
`;

const BookingFacts = styled.div`
  display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: .8rem 1.25rem; margin-top: 1.1rem; padding-top: 1rem;
  border-top: 1px solid #f0f0f0;
`;

const BookingFact = styled.div`
  display: flex; flex-direction: column; gap: .2rem;
  span { font-size: .65rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #999; }
  strong { font-size: .86rem; color: #222; word-break: break-word; }
`;

const BookingActions = styled.div`
  display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1.1rem;
`;

const ModuleInfo = styled.div`
  h4 { font-size: 14px; font-weight: 700; color: #1a1a1a; margin: 0 0 4px; }
  p { font-size: 13px; color: #555555; margin: 0; line-height: 1.5; }
  .sub { font-size: 12px; color: #888888; margin-top: 3px; }
  h4.dim { color: #aaaaaa; }
`;

const Amount = styled.span`
  font-weight: 700; color: #0a0a0a; font-variant-numeric: tabular-nums;
`;

const WarnBox = styled.div`
  background: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b;
  border-radius: 0 4px 4px 0; padding: 1rem 1.25rem; margin-bottom: 1.5rem;
  p { margin: 0; font-size: 13px; color: #8a7a40; line-height: 1.5; }
  strong { color: #8a7a40; }
`;

const TextArea = styled.textarea`
  width: 100%; min-height: 100px; padding: 12px; background: #ffffff;
  border: 1px solid #e0e0e0; border-radius: 4px; color: #1a1a1a;
  font-family: inherit; font-size: 14px; resize: vertical; outline: none;
  transition: border-color 0.15s; box-sizing: border-box;
  &:focus { border-color: #0a0a0a; box-shadow: 0 0 0 3px rgba(10,10,10,0.05); }
  &::placeholder { color: #aaaaaa; }
`;

const ItemsGrid = styled.div`
  display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;
`;

const ItemCard = styled.div`
  background: #ffffff; border: 1px solid #f0f0f0; border-radius: 4px; padding: 1rem;
  transition: border-color 0.2s; &:hover { border-color: #e0e0e0; }
`;

const ItemName = styled.div`
  font-size: 14px; font-weight: 700; color: #1a1a1a; margin-bottom: 4px; display: flex; align-items: center; gap: 8px;
`;

const ItemMeta = styled.div`
  font-size: 12px; color: #888888; line-height: 1.7;
`;

const ItemActions = styled.div`
  margin-top: 10px; display: flex; gap: 6px;
`;

const BtnGroup = styled.div`
  display: flex; gap: 6px; flex-shrink: 0;
`;

// Modal Components
const ModalOverlay = styled.div`
  display: ${p => p.$open ? 'flex' : 'none'}; position: fixed; inset: 0;
  background: ${p => p.$drawer ? 'rgba(24, 27, 31, 0.38)' : 'rgba(0,0,0,0.6)'};
  backdrop-filter: blur(4px); z-index: 200;
  align-items: center; justify-content: ${p => p.$drawer ? 'flex-end' : 'center'};
  padding: ${p => p.$drawer ? '0' : '20px'}; animation: ${fadeIn} 0.2s ease;
`;

const ModalBox = styled.div`
  background: ${p => p.$drawer ? '#f8f6f1' : '#ffffff'};
  border-radius: ${p => p.$drawer ? '0' : '8px'};
  width: 100%; max-width: ${p => p.$drawer ? '620px' : '500px'};
  height: ${p => p.$drawer ? '100dvh' : 'auto'};
  max-height: ${p => p.$drawer ? '100dvh' : '85vh'};
  overflow-y: auto; animation: ${p => p.$drawer ? css`chapelDrawerIn .28s ease` : css`${slideUp} 0.25s ease`};
  box-shadow: ${p => p.$drawer ? '-18px 0 48px rgba(0,0,0,.14)' : '0 10px 30px rgba(0,0,0,0.1)'};
  @keyframes chapelDrawerIn { from { transform: translateX(32px); opacity: .7; } to { transform: translateX(0); opacity: 1; } }
  ${p => p.$drawer && `
    @media (max-width: 620px) { max-width: 100%; }
    label { color: #77736d; font-size: 10px; letter-spacing: .12em; }
    input, select, textarea { background: #fff; border: 0; border-bottom: 1px dotted #29415e; border-radius: 0; }
  `}
`;

const ModalHead = styled.div`
  padding: 1.5rem 1.5rem 0; display: flex; align-items: center; justify-content: space-between;
  h3 { font-size: 1.125rem; font-weight: 700; margin: 0; color: #0a0a0a; }
`;

const ModalClose = styled.button`
  width: 32px; height: 32px; border-radius: 4px; border: 1px solid #e0e0e0;
  background: #ffffff; color: #555555; cursor: pointer; display: flex; align-items: center; justify-content: center;
  font-size: 13px; transition: all 0.15s;
  &:hover { color: #0a0a0a; border-color: #0a0a0a; }
`;

const ModalBody = styled.div`padding: 1.5rem;`;
const ModalFooter = styled.div`padding: 0 1.5rem 1.5rem; display: flex; gap: 8px; justify-content: flex-end;`;

const FormGroup = styled.div`margin-bottom: 1rem;`;
const FormError = styled.p`color: #b91c1c; font-size: 13px; margin: 12px 0 0;`;
const FormLabel = styled.label`
  display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; color: #555555; margin-bottom: 6px;
`;
const FormInput = styled.input`
  width: 100%; padding: 10px 12px; background: #ffffff; border: 1px solid #e0e0e0;
  border-radius: 4px; color: #1a1a1a; font-family: inherit; font-size: 14px; outline: none;
  transition: border-color 0.15s; box-sizing: border-box;
  &:focus { border-color: #0a0a0a; box-shadow: 0 0 0 3px rgba(10,10,10,0.05); }
  &::placeholder { color: #aaaaaa; }
`;
const FormSelect = styled.select`
  width: 100%; padding: 10px 12px; background: #ffffff; border: 1px solid #e0e0e0;
  border-radius: 4px; color: #1a1a1a; font-family: inherit; font-size: 14px; outline: none;
  transition: border-color 0.15s; cursor: pointer; appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 12px center; padding-right: 34px;
  &:focus { border-color: #0a0a0a; box-shadow: 0 0 0 3px rgba(10,10,10,0.05); }
`;
const FormRow = styled.div`
  display: grid; grid-template-columns: 1fr 1fr; gap: 12px;
  @media (max-width: 768px) { grid-template-columns: 1fr; }
`;

const FlowerFormBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(26, 22, 21, 0.38);
`;

const ChapelSectionDivider = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0 12px;
  color: #788493;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  &::after { content: ''; height: 1px; flex: 1; background: #d7dce2; }
`;

const ChapelExtensionRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 16px 0;
  padding: 14px 0;
  border-top: 1px solid #ece9e2;
  border-bottom: 1px solid #ece9e2;
  color: #343c45;
  font-size: 13px;
  small { display: block; margin-top: 3px; color: #8b7a68; font-size: 11px; }
  input { width: 18px; height: 18px; accent-color: #9d1f50; }
`;

const ChapelMessagePreview = styled.div`
  margin-top: 14px;
  padding: 14px;
  border: 1px solid #e8e4de;
  background: #faf9f7;
  color: #49443f;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  .preview-label { margin-bottom: 8px; color: #6b7280; font-size: 10px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
  .preview-note { margin-top: 10px; color: #8b7a68; font-size: 10px; }
`;

// Toast
const ToastContainer = styled.div`
  position: fixed; top: 16px; right: 16px; z-index: 300; display: flex; flex-direction: column; gap: 8px;
`;

const Toast = styled.div`
  background: #ffffff; border: 1px solid #e0e0e0; border-radius: 6px; padding: 12px 16px;
  font-size: 13px; color: #1a1a1a; box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  display: flex; align-items: center; gap: 8px; min-width: 260px;
  animation: ${p => p.$out ? toastOut : toastIn} 0.25s ease forwards; font-weight: 500;
`;

const TABS = [
  { key: 'chapel', label: 'Chapel / Viewing', icon: 'fa-church' },
  { key: 'coffin', label: 'Coffin', icon: 'fa-box' },
  { key: 'flowers', label: 'Flowers', icon: 'fa-seedling' },
  { key: 'hearse', label: 'Hearse', icon: 'fa-car-side' },
  { key: 'clothing', label: 'Clothing', icon: 'fa-shirt' },
  { key: 'requests', label: 'Special Requests', icon: 'fa-clipboard-list' },
];

const CAT_ICONS = {
  clothing: 'fa-shirt', footwear: 'fa-shoe-prints', accessory: 'fa-bow-tie',
  jewelry: 'fa-gem', personal: 'fa-suitcase'
};

const emptyFlowerBooking = {
  arrangement_type: '', flower_designs: '', initials: '', coffin_type: '',
  color_preference: '', any_color: true, ribbon_message: '', size: '', quantity: 1,
  funeral_date: '', service_time: '', route: '', vehicle_plate: '', contact_name: '',
  remarks: '', deceased_name: '', phone: '', branch: '', date: todayKey(),
  time: '10:00', priority: 'Normal', sample_uploads: [],
};

const BookingsTab = ({ deceased, nextOfKin, bookingRequest, onBookingRequestHandled, onBookingSummaryChange }) => {
  const d = deceased || {};
  const deceasedRecordId = d.deceased_id || d.deceasedId || d.id;
  const currentDeceasedId = useRef(deceasedRecordId);
  currentDeceasedId.current = deceasedRecordId;
  const [activeTab, setActiveTab] = useState('chapel');
  const [flowerBookings, setFlowerBookings] = useState([]);
  const [flowerLoading, setFlowerLoading] = useState(true);
  const [flowerError, setFlowerError] = useState('');
  const [flowerFormOpen, setFlowerFormOpen] = useState(false);
  const [flowerSaving, setFlowerSaving] = useState(false);
  const [newFlowerBooking, setNewFlowerBooking] = useState(() => ({
    ...emptyFlowerBooking,
    deceased_name: d.full_name || d.name || '',
    contact_name: nextOfKin?.full_name || nextOfKin?.name || d.contact_person || '',
    phone: nextOfKin?.contact || nextOfKin?.phone || nextOfKin?.phone_number || '',
    email: nextOfKin?.email || nextOfKin?.email_address || '',
  }));
  const [hearseBookings, setHearseBookings] = useState([]);
  const [hearseLoading, setHearseLoading] = useState(true);
  const [hearseError, setHearseError] = useState('');
  const [chapelBookings, setChapelBookings] = useState([]);
  const [chapelLoading, setChapelLoading] = useState(true);
  const [chapelError, setChapelError] = useState('');
  const [chapelSaving, setChapelSaving] = useState(false);
  const [editingChapel, setEditingChapel] = useState(null);
  const emptyChapelForm = {
    session_title: 'Chapel booking', audience: 'public', booking_date: '', start_time: '', end_time: '',
    location: '', chapel_name: 'Main Chapel', officiant: '', expected_attendees: '', attendee_limit: '',
    next_of_kin_name: '', next_of_kin_relationship: '', next_of_kin_phone: '', next_of_kin_email: '',
    extension_enabled: false, status: 'scheduled', notes: '',
  };
  const [chapelForm, setChapelForm] = useState(emptyChapelForm);
  const [specialRequests, setSpecialRequests] = useState('');
  const [clothingItems, setClothingItems] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null);
  const [showCoffinPicker, setShowCoffinPicker] = useState(false);
  const [assignedCoffin, setAssignedCoffin] = useState(() => {
    const assignment = d.coffin_assignment || d.coffinAssignment;
    if (!assignment) return null;
    return {
      coffin_name: assignment.coffin_name || assignment.name || assignment.coffin?.name,
      price: assignment.price ?? assignment.coffin?.price ?? null,
      color: assignment.color || assignment.coffin?.color || '',
      size: assignment.size || assignment.coffin?.size || '',
      rfid: assignment.rfid || '',
      status: assignment.status || 'Assigned',
      assigned_date: assignment.assigned_date || assignment.assignment_date || null,
    };
  });
  const [coffinLoading, setCoffinLoading] = useState(true);
  const [coffinError, setCoffinError] = useState('');
  const [hearseModalOpen, setHearseModalOpen] = useState(false);
  const [editingHearseBooking, setEditingHearseBooking] = useState(null);
  const [hearseModalLoading, setHearseModalLoading] = useState(false);
  const [hearseModalError, setHearseModalError] = useState('');
  const [hearseFleet, setHearseFleet] = useState([]);
  const [hearseBranches, setHearseBranches] = useState([]);
  const bookingActionHandlers = useRef({});

  // Clothing form state
  const [clothForm, setClothForm] = useState({
    category: 'clothing', name: '', by: '', date: '', condition: 'Good', notes: ''
  });

  useEffect(() => {
    fetchFlowerBookings();
    fetchClothingItems();
    fetchHearseBookings();
    fetchChapelBookings();
    fetchCoffinAssignment();
  }, [d.deceased_id, d.deceasedId, d.id]);

  const showToast = useCallback((type, msg) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, msg }]);
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, out: true } : t));
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 250);
    }, 3000);
  }, []);

  const fetchFlowerBookings = async () => {
    const requestDeceasedId = deceasedRecordId;
    setFlowerLoading(true);
    setFlowerError('');
    try {
      const slug = getTenantSlug();
      const headers = { 'x-tenant-slug': slug };
      const deceasedName = d.full_name || d.name || '';
      if (!deceasedName) throw new Error('The deceased name is not available for matching flower bookings.');
      const res = await axios.get('/api/v1/restpoint/florist/bookings', {
        headers,
        params: { deceased_id: requestDeceasedId, search: deceasedName, limit: 100 }
      });
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      const rows = Array.isArray(res.data?.data) ? res.data.data
        : Array.isArray(res.data?.data?.bookings) ? res.data.data.bookings
          : Array.isArray(res.data?.bookings) ? res.data.bookings : [];
      const normalizedName = deceasedName.trim().toLocaleLowerCase();
      setFlowerBookings(rows.filter((booking) =>
        String(booking.deceased_name || '').trim().toLocaleLowerCase() === normalizedName
      ));
    } catch (error) {
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      setFlowerBookings([]);
      setFlowerError(errorText(error, 'Could not load flower bookings.'));
    } finally {
      if (String(currentDeceasedId.current || '') === String(requestDeceasedId || '')) setFlowerLoading(false);
    }
  };

  const openFlowerForm = () => {
    setNewFlowerBooking({
      ...emptyFlowerBooking,
      deceased_name: d.full_name || d.name || '',
      contact_name: nextOfKin?.full_name || nextOfKin?.name || d.contact_person || '',
      phone: nextOfKin?.contact || nextOfKin?.phone || nextOfKin?.phone_number || d.phone_number || '',
      email: nextOfKin?.email || nextOfKin?.email_address || '',
      branch: displayText(d.branch_name || d.branch),
    });
    setFlowerFormOpen(true);
  };

  const submitFlowerBooking = async (event) => {
    event.preventDefault();
    if (flowerSaving) return;
    const deceasedName = newFlowerBooking.deceased_name.trim();
    const requestedItems = newFlowerBooking.arrangement_type
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (!deceasedName) {
      showToast('error', 'Enter the deceased name before creating the flower booking.');
      return;
    }
    if (!requestedItems.length) {
      showToast('error', 'Enter at least one requested flower item.');
      return;
    }

    setFlowerSaving(true);
    try {
      const clean = (value) => String(value || '').replace(/\|/g, '/').replace(/[[\]]/g, '').trim();
      const colors = newFlowerBooking.any_color
        ? []
        : newFlowerBooking.color_preference.split(',').map((color) => color.trim()).filter(Boolean);
      const quantity = Math.max(1, Number(newFlowerBooking.quantity) || 1);
      const designs = newFlowerBooking.flower_designs.split(',').map((value) => value.trim()).filter(Boolean);
      const notes = [
        `[TYPES:${requestedItems.map(clean).join('|')}]`,
        `[WHEN:${newFlowerBooking.date || todayKey()} ${newFlowerBooking.time || '10:00'}]`,
        designs.length ? `[DESIGN:${designs.map(clean).join(', ')}]` : '',
        newFlowerBooking.initials.trim() ? `[INITIALS:${clean(newFlowerBooking.initials)}]` : '',
        newFlowerBooking.coffin_type.trim() ? `[COFFIN:${clean(newFlowerBooking.coffin_type)}]` : '',
        newFlowerBooking.service_time ? `[SERVICE-TIME:${clean(newFlowerBooking.service_time)}]` : '',
        newFlowerBooking.contact_name.trim() ? `[CONTACT:${clean(newFlowerBooking.contact_name)}]` : '',
      ].filter(Boolean).join(' ');
      const payload = {
        arrangement_name: requestedItems.join(', '),
        arrangement_type: requestedItems.join(', '),
        flower_type: requestedItems.join(', '),
        flower_description: designs.join(', '),
        arrangements: requestedItems.map((name) => ({
          arrangement_id: null,
          name,
          colors,
          quantity,
        })),
        quantity: requestedItems.length * quantity,
        deceased_name: deceasedName,
        deceased_gender: d.sex || d.gender || null,
        booked_by: newFlowerBooking.contact_name || nextOfKin?.full_name || nextOfKin?.name || 'System',
        phone: newFlowerBooking.phone || undefined,
        email: newFlowerBooking.email || undefined,
        branch: newFlowerBooking.branch || undefined,
        funeral_home: newFlowerBooking.branch || undefined,
        date: newFlowerBooking.date || todayKey(),
        time: newFlowerBooking.time || '10:00',
        funeral_date: newFlowerBooking.funeral_date || null,
        ribbon_color: colors[0] || null,
        primary_color: colors[0] || (newFlowerBooking.any_color ? 'Any color (florist choice)' : null),
        accent_color: colors.slice(1).join(', ') || null,
        ribbon_message: newFlowerBooking.ribbon_message || null,
        special_instructions: newFlowerBooking.remarks || null,
        notes: notes || null,
      };
      const createResponse = await axios.post('/api/v1/restpoint/florist/bookings', payload, {
        headers: { 'x-tenant-slug': getTenantSlug() },
      });
      setFlowerFormOpen(false);
      await fetchFlowerBookings();
      const saved = createResponse.data?.data;
      const bookingId = saved?.id || saved?.booking_id;
      const sampleFiles = newFlowerBooking.sample_uploads || [];
      if (sampleFiles.length && bookingId) {
        const formData = new FormData();
        sampleFiles.forEach((file) => formData.append('images', file));
        try {
          await axios.post(`/api/v1/restpoint/florist/bookings/${encodeURIComponent(bookingId)}/samples`, formData, {
            headers: { 'x-tenant-slug': getTenantSlug() },
          });
          showToast('success', 'Flower booking created with reference photos.');
        } catch (error) {
          showToast('error', `Flower booking was created, but the reference photos could not be saved: ${errorText(error, 'Upload failed.')}`);
        }
      } else if (sampleFiles.length) {
        showToast('error', 'Flower booking was created, but its reference photos could not be linked.');
      } else {
        showToast('success', 'Flower booking created.');
      }
    } catch (error) {
      showToast('error', errorText(error, 'Could not create the flower booking.'));
    } finally {
      setFlowerSaving(false);
    }
  };

  const fetchHearseBookings = async () => {
    const deceasedId = d.deceased_id || d.deceasedId || d.id;
    if (!deceasedId) {
      setHearseBookings([]);
      setHearseError('');
      setHearseLoading(false);
      return;
    }
    setHearseLoading(true);
    setHearseError('');
    try {
      const res = await axios.get('/api/v1/restpoint/hearse-bookings', {
        headers: { 'x-tenant-slug': getTenantSlug() },
        params: { deceased_id: deceasedId },
      });
      if (String(currentDeceasedId.current || '') !== String(deceasedId || '')) return;
      const rows = Array.isArray(res.data?.bookings) ? res.data.bookings
        : Array.isArray(res.data?.data?.bookings) ? res.data.data.bookings
          : Array.isArray(res.data?.data) ? res.data.data : [];
      // The profile must never display tenant-wide/fleet bookings. Keep only
      // rows explicitly attached to this deceased record, even if an older
      // backend deployment ignores the deceased_id query parameter.
      const relatedRows = Array.isArray(rows)
        ? rows.filter((booking) => String(booking.deceased_id ?? booking.deceasedId ?? '') === String(deceasedId))
        : [];
      setHearseBookings(relatedRows);
    } catch (error) {
      if (String(currentDeceasedId.current || '') !== String(deceasedId || '')) return;
      setHearseError(errorText(error, 'Could not load hearse bookings.'));
      setHearseBookings([]);
    } finally {
      if (String(currentDeceasedId.current || '') === String(deceasedId || '')) setHearseLoading(false);
    }
  };

  const editHearseBooking = (booking) => {
    setEditingHearseBooking(booking);
    setHearseModalError('');
    setHearseModalOpen(true);
  };

  const postponeHearseBooking = async (booking) => {
    const bookingId = booking?.booking_id || booking?.id;
    if (!bookingId) return;
    const currentDate = String(booking.booking_date || booking.from_timestamp || '').slice(0, 10);
    const newDate = window.prompt('Enter the new booking date (YYYY-MM-DD):', currentDate);
    if (!newDate || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      if (newDate) showToast('error', 'Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    try {
      await apiClient.patch(`/hearse-bookings/${encodeURIComponent(bookingId)}/postpone`, {
        new_departure_time: newDate,
        reason: 'Postponed from deceased profile',
      });
      await fetchHearseBookings();
      showToast('success', 'Hearse booking postponed.');
    } catch (error) {
      showToast('error', errorText(error, 'Could not postpone this booking.'));
    }
  };

  const deleteHearseBooking = async (booking) => {
    const bookingId = booking?.booking_id || booking?.id;
    if (!bookingId || !deceasedRecordId) return;
    if (!window.confirm(`Delete booking ${booking.booking_code || bookingId}? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/hearse-bookings/${encodeURIComponent(bookingId)}`, {
        data: { deceased_id: deceasedRecordId },
      });
      await fetchHearseBookings();
      showToast('success', 'Hearse booking deleted.');
    } catch (error) {
      showToast('error', errorText(error, 'Could not delete this booking.'));
    }
  };

  const openHearseBooking = async () => {
    setHearseModalError('');
    setHearseModalLoading(true);
    try {
      const [fleetResponse, branchesResponse] = await Promise.all([
        apiClient.get('/hearses'),
        apiClient.get(`/tenant/${encodeURIComponent(getTenantSlug())}/branches`).catch(() => null),
      ]);
      const fleet = fleetResponse.data?.hearses || fleetResponse.data?.data?.hearses || fleetResponse.data?.data || [];
      const branchPayload = branchesResponse?.data;
      const branches = Array.isArray(branchPayload) ? branchPayload
        : Array.isArray(branchPayload?.data) ? branchPayload.data
          : branchPayload?.data?.branches || branchPayload?.branches || getCachedBranches();
      setHearseFleet(Array.isArray(fleet) ? fleet : []);
      setHearseBranches(Array.isArray(branches) ? branches : []);
      setHearseModalOpen(true);
    } catch (error) {
      setHearseModalError(errorText(error, 'Could not load the hearse fleet. Please try again.'));
    } finally {
      setHearseModalLoading(false);
    }
  };

  const fetchCoffinAssignment = async () => {
    const requestDeceasedId = deceasedRecordId;
    setCoffinLoading(true);
    setCoffinError('');
    if (!deceasedRecordId) {
      setAssignedCoffin(null);
      setCoffinLoading(false);
      return;
    }
    try {
      const res = await apiClient.get(`/coffins/assigned/${encodeURIComponent(deceasedRecordId)}`);
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      const assignment = res.data?.assignment || res.data?.data?.assignment || res.data?.data || null;
      if (assignment) {
        setAssignedCoffin({
          coffin_name: assignment.coffin_name,
          price: assignment.price ?? null,
          color: assignment.color || '',
          size: assignment.size || '',
          rfid: assignment.rfid || '',
          status: 'Assigned',
          assigned_date: assignment.assigned_date || null,
        });
      } else {
        setAssignedCoffin(null);
      }
    } catch (error) {
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      console.warn('Could not load persisted coffin assignment:', error?.message || error);
      setCoffinError(errorText(error, 'Could not load coffin assignment.'));
    } finally {
      if (String(currentDeceasedId.current || '') === String(requestDeceasedId || '')) setCoffinLoading(false);
    }
  };
  const fetchChapelBookings = async () => {
    const requestDeceasedId = deceasedRecordId;
    if (!deceasedRecordId) {
      setChapelBookings([]);
      setChapelLoading(false);
      return;
    }
    setChapelLoading(true);
    setChapelError('');
    try {
      const res = await apiClient.get(`/deceased/${encodeURIComponent(deceasedRecordId)}/viewing-bookings`);
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      const list = res.data?.data?.bookings || res.data?.data || res.data?.bookings || [];
      setChapelBookings(Array.isArray(list) ? list : []);
    } catch (error) {
      if (String(currentDeceasedId.current || '') !== String(requestDeceasedId || '')) return;
      setChapelError(errorText(error, 'Could not load viewing bookings.'));
      setChapelBookings([]);
    } finally {
      if (String(currentDeceasedId.current || '') === String(requestDeceasedId || '')) setChapelLoading(false);
    }
  };

  const openChapelForm = (booking = null) => {
    setEditingChapel(booking);
    setChapelError('');
    setChapelForm(booking ? {
      session_title: booking.session_title || '', audience: booking.audience || 'public',
      booking_date: String(booking.booking_date || '').slice(0, 10), start_time: String(booking.start_time || '').slice(0, 5),
      end_time: String(booking.end_time || '').slice(0, 5), location: booking.location || '', chapel_name: booking.chapel_name || '',
      officiant: booking.officiant || '', expected_attendees: booking.expected_attendees ?? '', attendee_limit: booking.attendee_limit ?? '',
      next_of_kin_name: booking.next_of_kin_name || '',
      next_of_kin_relationship: booking.next_of_kin_relationship || '',
      next_of_kin_phone: booking.next_of_kin_phone || '',
      next_of_kin_email: booking.next_of_kin_email || '',
      extension_enabled: booking.extension_enabled === true || Number(booking.extension_enabled) === 1,
      status: booking.status || 'scheduled', notes: booking.notes || '',
    } : {
      ...emptyChapelForm,
      booking_date: todayKey(),
      next_of_kin_name: nextOfKin?.full_name || nextOfKin?.name || '',
      next_of_kin_relationship: nextOfKin?.relationship || '',
      next_of_kin_phone: nextOfKin?.contact || nextOfKin?.phone || nextOfKin?.phone_number || '',
      next_of_kin_email: nextOfKin?.email || nextOfKin?.email_address || '',
    });
    setModal('chapel');
  };

  bookingActionHandlers.current = { openChapelForm, openFlowerForm, openHearseBooking, onBookingRequestHandled };
  useEffect(() => {
    if (!bookingRequest) return;
    const handlers = bookingActionHandlers.current;
    if (bookingRequest.service === 'chapel') handlers.openChapelForm?.();
    if (bookingRequest.service === 'coffin') setShowCoffinPicker(true);
    if (bookingRequest.service === 'flowers') handlers.openFlowerForm?.();
    if (bookingRequest.service === 'hearse') handlers.openHearseBooking?.();
    handlers.onBookingRequestHandled?.(bookingRequest.id);
  }, [bookingRequest]);

  const chapelEndTime = (startTime, extension) => {
    if (!/^\d{2}:\d{2}$/.test(startTime || '')) return '';
    const [hour, minute] = startTime.split(':').map(Number);
    const endMinutes = (hour * 60) + minute + (extension ? 180 : 60);
    return `${String(Math.floor(endMinutes / 60) % 24).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
  };

  const saveChapelBooking = async (event) => {
    event.preventDefault();
    if (!deceasedRecordId) return setChapelError('This deceased record has no ID, so a booking cannot be attached.');
    const [startHour, startMinute] = (chapelForm.start_time || '').split(':').map(Number);
    const durationMinutes = chapelForm.extension_enabled ? 180 : 60;
    if (!Number.isFinite(startHour) || !Number.isFinite(startMinute) || (startHour * 60) + startMinute + durationMinutes >= 24 * 60) {
      return setChapelError('Choose a start time that allows the booking to finish before midnight.');
    }
    setChapelSaving(true);
    setChapelError('');
    try {
      const url = `/deceased/${encodeURIComponent(deceasedRecordId)}/viewing-bookings`;
      const payload = {
        ...chapelForm,
        session_title: chapelForm.session_title || 'Chapel booking',
        end_time: chapelEndTime(chapelForm.start_time, chapelForm.extension_enabled),
      };
      if (editingChapel?.id) await apiClient.put(`${url}/${editingChapel.id}`, payload);
      else await apiClient.post(url, payload);
      setModal(null);
      await fetchChapelBookings();
      showToast('success', editingChapel ? 'Viewing booking updated' : 'Viewing booking saved');
    } catch (error) {
      setChapelError(errorText(error, 'Could not save the viewing booking.'));
    } finally {
      setChapelSaving(false);
    }
  };

  const cancelChapelBooking = async (booking) => {
    if (!booking?.id) return;
    try {
      await apiClient.put(`/deceased/${encodeURIComponent(deceasedRecordId)}/viewing-bookings/${booking.id}`, { status: 'cancelled' });
      await fetchChapelBookings();
      showToast('success', 'Viewing booking cancelled');
    } catch (error) {
      showToast('error', errorText(error, 'Could not cancel the viewing booking'));
    }
  };

  const fetchClothingItems = async () => {
    try {
      const slug = getTenantSlug();
      const token = getAuthToken ? getAuthToken() : localStorage.getItem('token') || '';
      const res = await axios.get(`${env.FULL_API_URL}/deceased/${d.id || d.deceased_id}/clothing`, {
        headers: { 'x-tenant-slug': slug, 'Authorization': `Bearer ${token}` }
      });
      if (res.data?.data) {
        setClothingItems(Array.isArray(res.data.data) ? res.data.data : []);
      }
    } catch (e) {
      setClothingItems([]);
    }
  };

  const addClothingItem = async () => {
    if (!clothForm.name.trim()) { showToast('error', 'Please enter item description'); return; }
    if (!clothForm.by.trim()) { showToast('error', 'Please enter who dropped it off'); return; }

    try {
      const slug = getTenantSlug();
      const token = getAuthToken ? getAuthToken() : localStorage.getItem('token') || '';
      const res = await axios.post(`${env.FULL_API_URL}/deceased/${d.id || d.deceased_id}/clothing`, {
        ...clothForm,
        date: clothForm.date || todayKey()
      }, {
        headers: { 'x-tenant-slug': slug, 'Authorization': `Bearer ${token}` }
      });
      if (res.data?.data) {
        setClothingItems(prev => [res.data.data, ...prev]);
      }
      setModal(null);
      setClothForm({ category: 'clothing', name: '', by: '', date: '', condition: 'Good', notes: '' });
      showToast('success', `"${clothForm.name}" added`);
    } catch (e) {
      // Fallback: add locally
      const newItem = {
        id: Date.now(),
        category: clothForm.category,
        name: clothForm.name,
        detail: clothForm.condition + ' condition',
        by: clothForm.by,
        date: clothForm.date ? new Date(clothForm.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Today',
        condition: clothForm.condition,
        notes: clothForm.notes
      };
      setClothingItems(prev => [newItem, ...prev]);
      setModal(null);
      setClothForm({ category: 'clothing', name: '', by: '', date: '', condition: 'Good', notes: '' });
      showToast('success', `"${clothForm.name}" added`);
    }
  };

  const removeClothing = (id) => {
    const item = clothingItems.find(x => x.id === id);
    if (item) {
      setClothingItems(prev => prev.filter(x => x.id !== id));
      showToast('error', `"${item.name}" removed`);
    }
  };

  const openModal = (id) => setModal(id);
  const closeModal = () => setModal(null);

  const getStatusVariant = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'confirmed' || s === 'assigned') return 'confirmed';
    if (s === 'scheduled') return 'scheduled';
    return 'pending';
  };

  const formatDateStr = (dt) => {
    if (!dt) return '—';
    return new Date(dt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  useEffect(() => {
    onBookingSummaryChange?.({
      flowers: {
        status: flowerLoading ? 'loading' : flowerError ? 'error' : 'ready',
        bookings: flowerBookings.filter((booking) => !['cancelled', 'canceled'].includes(String(booking.status || '').toLowerCase())),
        error: flowerError,
      },
      chapel: {
        status: chapelLoading ? 'loading' : chapelError ? 'error' : 'ready',
        bookings: chapelBookings.filter((booking) => !['cancelled', 'canceled'].includes(String(booking.status || '').toLowerCase())),
        error: chapelError,
      },
      coffin: {
        status: coffinLoading ? 'loading' : coffinError ? 'error' : 'ready',
        bookings: assignedCoffin ? [assignedCoffin] : [],
        error: coffinError,
      },
      hearse: {
        status: hearseLoading ? 'loading' : hearseError ? 'error' : 'ready',
        bookings: hearseBookings.filter((booking) => !['cancelled', 'canceled'].includes(String(booking.status || '').toLowerCase())),
        error: hearseError,
      },
    });
  }, [
    onBookingSummaryChange,
    flowerBookings, flowerLoading, flowerError,
    chapelBookings, chapelLoading, chapelError,
    assignedCoffin, coffinLoading, coffinError,
    hearseBookings, hearseLoading, hearseError,
  ]);

  const chapelMessagePreview = (() => {
    if (!chapelForm.booking_date || !chapelForm.start_time || !chapelForm.next_of_kin_name || !chapelForm.next_of_kin_phone) {
      return 'Add the date, time, next of kin name, and phone number to preview the message.';
    }
    const date = new Date(`${chapelForm.booking_date}T00:00:00`).toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    const [hour, minute] = chapelForm.start_time.split(':').map(Number);
    const time = `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
    const extension = chapelForm.extension_enabled ? ' (including a 2-hour extension)' : '';
    const relationship = chapelForm.next_of_kin_relationship ? ` (${chapelForm.next_of_kin_relationship})` : '';
    return `Dear ${chapelForm.next_of_kin_name}${relationship},\n\nThe chapel has been booked for ${d.full_name || d.name || 'your loved one'} on ${date} at ${time}${extension}.\n\nPlease arrive 15 minutes early. Contact the chapel office if you need to reschedule.`;
  })();

  const TOAST_ICONS = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };

  return (
    <Wrapper>
      {flowerFormOpen && (
        <>
          <FlowerFormBackdrop onClick={() => setFlowerFormOpen(false)} aria-hidden="true" />
          <FlowerBookingForm
            newBooking={newFlowerBooking}
            setNewBooking={setNewFlowerBooking}
            submitBooking={submitFlowerBooking}
            placingOrder={flowerSaving}
            editingBookingId={null}
            evCountByDate={{}}
            onClose={() => setFlowerFormOpen(false)}
          />
        </>
      )}
      {/* Navigation Tabs */}
      <NavBar role="tablist">
        {TABS.map(tab => (
          <NavTab
            key={tab.key}
            $active={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            role="tab"
          >
            <i className={`fas ${tab.icon}`} style={{ fontSize: 12 }}></i>
            {tab.label}
          </NavTab>
        ))}
      </NavBar>

      {/* ════ CHAPEL / BODY VIEWING ════ */}
      <Section $active={activeTab === 'chapel'} role="tabpanel">
        <SectionTitle>Body Viewing & Chapel Service</SectionTitle>
        {(() => {
          const primary = chapelBookings.find((booking) => !['cancelled', 'completed'].includes(String(booking.status || '').toLowerCase()));
          return (
        <DetailGrid>
          <DetailItem>
            <DetailLabel>Scheduled Date</DetailLabel>
            <DetailValue>{primary?.booking_date ? formatDate(primary.booking_date) : 'Not scheduled'}</DetailValue>
          </DetailItem>
          <DetailItem>
            <DetailLabel>Time</DetailLabel>
            <DetailValue>{primary ? `${String(primary.start_time || '').slice(0, 5)} – ${String(primary.end_time || '').slice(0, 5)}` : '—'}</DetailValue>
          </DetailItem>
          <DetailItem>
            <DetailLabel>Chapel</DetailLabel>
            <DetailValue>{primary?.chapel_name || '—'}</DetailValue>
          </DetailItem>
          <DetailItem>
            <DetailLabel>Chapel Status</DetailLabel>
            <DetailValue>
              <Status $variant={getStatusVariant(primary?.status || 'pending')}>
                <StatusDot $variant={getStatusVariant(primary?.status || 'pending')} />
                {primary?.status || 'Not scheduled'}
              </Status>
            </DetailValue>
          </DetailItem>
          <DetailItem>
            <DetailLabel>Officiant</DetailLabel>
            <DetailValue>{primary?.officiant || '—'}</DetailValue>
          </DetailItem>
          <DetailItem>
            <DetailLabel>Expected Attendees</DetailLabel>
            <DetailValue>{primary?.expected_attendees ?? '—'}</DetailValue>
          </DetailItem>
        </DetailGrid>
          );
        })()}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Btn $primary $sm onClick={() => openChapelForm()}>
            <i className="fas fa-calendar-pen"></i> Schedule Chapel / Viewing
          </Btn>
        </div>
        <SectionHead><span>{String(chapelBookings.filter((booking) => booking.status !== 'cancelled').length).padStart(2, '0')}</span> Viewing Sessions</SectionHead>
        {chapelLoading ? (
          <ModuleCard><ModuleInfo><h4>Loading viewing bookings…</h4></ModuleInfo></ModuleCard>
        ) : chapelError && !chapelBookings.length ? (
          <ModuleCard $dashed><ModuleInfo><h4>Viewing bookings unavailable</h4><p>{chapelError}</p></ModuleInfo><Btn $sm onClick={fetchChapelBookings}>Retry</Btn></ModuleCard>
        ) : chapelBookings.filter((booking) => booking.status !== 'cancelled').length ? chapelBookings.filter((booking) => booking.status !== 'cancelled').map((booking) => (
          <ModuleCard key={booking.id}>
            <ModuleInfo>
              <h4>{booking.session_title}{booking.audience === 'private' ? ' — Private' : ''}</h4>
              <p>{formatDate(booking.booking_date)} · {String(booking.start_time || '').slice(0, 5)} — {String(booking.end_time || '').slice(0, 5)} · {booking.location || booking.chapel_name || 'Location not set'}</p>
              <p className="sub">{booking.audience === 'private' ? 'Private viewing' : 'Open viewing'}{booking.attendee_limit ? ` · Max ${booking.attendee_limit} attendees` : ' · No attendee limit'}{booking.officiant ? ` · Officiant: ${booking.officiant}` : ''}</p>
            </ModuleInfo>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <Status $variant={getStatusVariant(booking.status)}><StatusDot $variant={getStatusVariant(booking.status)} />{booking.status || 'scheduled'}</Status>
              <BtnGroup>
                <Btn $sm onClick={() => openChapelForm(booking)}><i className="fas fa-pen"></i> Edit</Btn>
                <Btn $sm $danger onClick={() => cancelChapelBooking(booking)}><i className="fas fa-times"></i> Cancel</Btn>
              </BtnGroup>
            </div>
          </ModuleCard>
        )) : (
          <ModuleCard $dashed><ModuleInfo><h4 className="dim">No viewing sessions scheduled</h4><p>Schedule a chapel service or viewing session for this deceased.</p></ModuleInfo><Btn $primary $sm onClick={() => openChapelForm()}><i className="fas fa-plus"></i> Add session</Btn></ModuleCard>
        )}
      </Section>

      {/* ════ COFFIN ════ */}
      <Section $active={activeTab === 'coffin'} role="tabpanel">
        <SectionTitle>Coffin Booking</SectionTitle>
        <SectionHead><span>01</span> Assigned Coffin</SectionHead>
        <CoffinAssignmentCard>
          <CoffinAssignmentTop>
            <div>
              <CoffinName>{displayText(assignedCoffin?.coffin_name) || displayText(d.coffin_name) || 'No Coffin Assigned'}</CoffinName>
              <CoffinDescription>
                {displayText(assignedCoffin?.color || d.coffin_color)}
                {(assignedCoffin?.size || d.coffin_size) ? ` · ${displayText(assignedCoffin?.size || d.coffin_size)}` : ''}
                {(!assignedCoffin?.color && !d.coffin_color && !assignedCoffin?.size && !d.coffin_size) ? `${displayText(d.coffin_type)} ${displayText(d.coffin_material)}` : ''}
              </CoffinDescription>
              {(assignedCoffin?.price ?? d.coffin_price) ? (
                <CoffinPrice>KES {parseFloat(assignedCoffin?.price ?? d.coffin_price).toLocaleString()}</CoffinPrice>
              ) : null}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <Status $variant={getStatusVariant(assignedCoffin?.status || d.coffin_status)}>
                <StatusDot $variant={getStatusVariant(assignedCoffin?.status || d.coffin_status)} />
                {assignedCoffin?.status || d.coffin_status || 'Not assigned'}
              </Status>
              <BtnGroup>
                <Btn $sm onClick={() => setShowCoffinPicker(true)}>
                  <i className="fas fa-box"></i> {assignedCoffin?.coffin_name || d.coffin_name ? 'Change coffin' : 'Book coffin'}
                </Btn>
              </BtnGroup>
            </div>
          </CoffinAssignmentTop>
          <CoffinFacts>
            <CoffinFact><span>Status</span><strong>{assignedCoffin?.status || d.coffin_status || 'Not assigned'}</strong></CoffinFact>
            <CoffinFact><span>Assigned</span><strong>{formatDateStr(assignedCoffin?.assigned_date || d.coffin_assigned_date)}</strong></CoffinFact>
            <CoffinFact><span>RFID</span><strong>{assignedCoffin?.rfid || d.coffin_rfid || '—'}</strong></CoffinFact>
          </CoffinFacts>
        </CoffinAssignmentCard>
      </Section>

      {/* ════ FLOWERS ════ */}
      <Section $active={activeTab === 'flowers'} role="tabpanel">
        <SectionTitle>Flower Bookings</SectionTitle>
        <SectionHead><span>{String(flowerBookings.length).padStart(2, '0')}</span> Flower orders linked to this deceased</SectionHead>
        {flowerLoading ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#aaaaaa' }}>Loading flower bookings...</div>
        ) : flowerError ? (
          <ModuleCard $dashed>
            <ModuleInfo><h4>Flower bookings unavailable</h4><p>{flowerError}</p></ModuleInfo>
            <Btn $sm onClick={fetchFlowerBookings}>Retry</Btn>
          </ModuleCard>
        ) : flowerBookings.length > 0 ? (
          flowerBookings.map((booking, i) => (
              <ModuleCard key={booking.id || i}>
                <ModuleInfo>
                  <h4>{booking.flower_type || 'Flower Booking'}</h4>
                  <p>
                    {booking.service_type || ''} · <Amount>KES {parseFloat(booking.amount || 0).toLocaleString()}</Amount>
                  </p>
                  <p className="sub">
                    Delivery: {formatDate(booking.delivery_date)} at {booking.delivery_time || '—'} · Status: {booking.status || 'pending'}
                  </p>
                </ModuleInfo>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <Status $variant={getStatusVariant(booking.status)}>
                    <StatusDot $variant={getStatusVariant(booking.status)} />
                    {booking.status || 'Pending'}
                  </Status>
                </div>
              </ModuleCard>
          ))
        ) : (
          <ModuleCard $dashed>
            <ModuleInfo>
              <h4 className="dim">No flower bookings linked</h4>
              <p>Flower bookings for this deceased will appear here when recorded.</p>
            </ModuleInfo>
          </ModuleCard>
        )}
      </Section>

      {/* ════ HEARSE ════ */}
      <Section $active={activeTab === 'hearse'} role="tabpanel">
        <SectionTitle>Hearse Booking</SectionTitle>
        <SectionHead><span>{String(hearseBookings.length).padStart(2, '0')}</span> Hearse bookings linked to this deceased</SectionHead>
        <Btn $primary onClick={openHearseBooking} disabled={hearseModalLoading}>
          <i className="fas fa-plus"></i> {hearseModalLoading ? 'Loading hearses…' : 'Book hearse for this deceased'}
        </Btn>
        {hearseModalError && <p role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>{hearseModalError}</p>}
        {hearseBookings.length ? hearseBookings.map((booking) => (
          <HearseBookingCard key={booking.booking_id || booking.id}>
            <HearseBookingTop>
              <div>
                <BookingNumber>{booking.booking_code || `Booking ${booking.booking_id || booking.id}`}</BookingNumber>
                <BookingVehicle>
                  {booking.hearse_name || booking.model || 'Hearse'}
                  {(booking.plate_number || booking.hearse_plate) && <BookingPlate>{booking.plate_number || booking.hearse_plate}</BookingPlate>}
                </BookingVehicle>
              </div>
              <Status $variant={getStatusVariant(booking.status)}><StatusDot $variant={getStatusVariant(booking.status)} />{booking.status || 'Pending'}</Status>
            </HearseBookingTop>
            <BookingFacts>
              <BookingFact><span>Route</span><strong>{booking.from_location || 'Pickup not set'} → {booking.to_location || booking.destination || 'Destination not set'}</strong></BookingFact>
              <BookingFact><span>Date</span><strong>{booking.booking_date || booking.from_timestamp ? formatDateStr(booking.booking_date || booking.from_timestamp) : 'Date pending'}</strong></BookingFact>
              <BookingFact><span>Service charge</span><strong>KES {Number(booking.service_charge || 0).toLocaleString()}</strong></BookingFact>
              <BookingFact><span>Client</span><strong>{booking.client_name || '—'}</strong></BookingFact>
            </BookingFacts>
            <BookingActions>
              <Btn $sm onClick={() => editHearseBooking(booking)}><i className="fas fa-pen"></i> Edit</Btn>
              {!['cancelled', 'completed'].includes(String(booking.status || '').toLowerCase()) && <Btn $sm onClick={() => postponeHearseBooking(booking)}><i className="fas fa-calendar-alt"></i> Postpone</Btn>}
              <Btn $sm $danger onClick={() => deleteHearseBooking(booking)}><i className="fas fa-trash"></i> Delete</Btn>
            </BookingActions>
          </HearseBookingCard>
        )) : (
          <ModuleCard $dashed><ModuleInfo><h4 className="dim">No hearse booking linked</h4><p>Bookings created with this deceased profile will appear here.</p></ModuleInfo></ModuleCard>
        )}
      </Section>

      {/* ════ CLOTHING ════ */}
      <Section $active={activeTab === 'clothing'} role="tabpanel">
        <SectionTitle>Clothing & Dropped Items</SectionTitle>
        <ClothingSummaryCard>
          <ClothingSummaryItem><DetailLabel>Total Items</DetailLabel><ClothingTotal>{clothingItems.length}</ClothingTotal></ClothingSummaryItem>
          <ClothingSummaryItem><DetailLabel>Received By</DetailLabel><DetailValue>{d.clothing_received_by || '—'}</DetailValue></ClothingSummaryItem>
          <ClothingSummaryItem><DetailLabel>Last Update</DetailLabel><DetailValue>{d.clothing_last_update ? formatDateStr(d.clothing_last_update) : '—'}</DetailValue></ClothingSummaryItem>
          <ClothingSummaryItem><DetailLabel>Record Status</DetailLabel><DetailValue>{clothingItems.length ? 'Items received' : 'No items recorded'}</DetailValue></ClothingSummaryItem>
        </ClothingSummaryCard>
        <SectionHead><span>01</span> Dropped Off Items</SectionHead>
        {clothingItems.length > 0 ? (
          <div>
            {clothingItems.map(item => (
              <DroppedItemCard key={item.id}>
                <div><DroppedItemName><i className={`fas ${CAT_ICONS[item.category] || 'fa-box'}`}></i>{item.name || 'Unnamed item'}</DroppedItemName><DroppedItemCategory>{item.category || 'Personal item'}</DroppedItemCategory></div>
                <DroppedItemDetails>
                  <DroppedItemFact><span>Description</span><strong>{item.detail || item.description || '—'}</strong></DroppedItemFact>
                  <DroppedItemFact><span>Condition</span><strong>{item.condition || '—'}</strong></DroppedItemFact>
                  <DroppedItemFact><span>Dropped by</span><strong>{item.by || item.dropped_by || '—'}</strong></DroppedItemFact>
                  <DroppedItemFact><span>Date received</span><strong>{item.date ? formatDateStr(item.date) : '—'}</strong></DroppedItemFact>
                  {(item.notes || item.note) && <DroppedItemFact><span>Notes</span><em>{item.notes || item.note}</em></DroppedItemFact>}
                </DroppedItemDetails>
                <ItemActions><Btn $sm onClick={() => showToast('info', 'Item details')}><i className="fas fa-eye"></i> View</Btn><Btn $sm $danger onClick={() => removeClothing(item.id)}><i className="fas fa-trash"></i> Delete</Btn></ItemActions>
              </DroppedItemCard>
            ))}
          </div>
        ) : (
          <ModuleCard $dashed>
            <ModuleInfo>
              <h4 className="dim">No Items Recorded</h4>
              <p>Record new clothing or personal items received</p>
            </ModuleInfo>
            <Btn $primary $sm onClick={() => openModal('clothing')}>
              <i className="fas fa-plus"></i> Add Item
            </Btn>
          </ModuleCard>
        )}
      </Section>

      {/* ════ SPECIAL REQUESTS ════ */}
      <Section $active={activeTab === 'requests'} role="tabpanel">
        <SectionTitle>Special Requests</SectionTitle>
        <WarnBox>
          <p><strong>Note:</strong> Add any special requirements for the service, viewing arrangements, or specific requests here.</p>
        </WarnBox>
        <TextArea
          placeholder="Enter special requests (e.g., specific hymns, cultural requirements, accessibility needs, etc.)"
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
        />
      </Section>

      {/* ════ MODALS ════ */}

      {/* Chapel booking drawer */}
      <ModalOverlay $open={modal === 'chapel'} $drawer onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <ModalBox $drawer role="dialog" aria-modal="true" aria-labelledby="chapel-booking-title">
          <ModalHead style={{ padding: '22px 28px', borderBottom: '1px solid #e8e4de', background: '#fff' }}>
            <h3 id="chapel-booking-title" style={{ fontFamily: 'Georgia, serif', fontSize: 24, fontWeight: 500, color: '#342b2d' }}>
              <i className="fas fa-church" style={{ color: '#8a1b46', marginRight: 10 }}></i>
              Chapel <span style={{ color: '#9b9187', fontSize: 16 }}>· booking</span>
            </h3>
            <ModalClose aria-label="Close chapel booking" onClick={closeModal}><i className="fas fa-times"></i></ModalClose>
          </ModalHead>
          <form onSubmit={saveChapelBooking}>
            <ModalBody style={{ padding: '22px 28px' }}>
              <FormRow>
                <FormGroup>
                  <FormLabel>Date</FormLabel>
                  <FormInput type="date" required value={chapelForm.booking_date} onChange={(e) => setChapelForm((p) => ({ ...p, booking_date: e.target.value }))} />
                </FormGroup>
                <FormGroup>
                  <FormLabel>Time</FormLabel>
                  <FormInput type="time" required value={chapelForm.start_time} onChange={(e) => setChapelForm((p) => ({ ...p, start_time: e.target.value }))} />
                </FormGroup>
              </FormRow>

              <ChapelSectionDivider>Family details</ChapelSectionDivider>
              <FormRow>
                <FormGroup>
                  <FormLabel>Next of kin name</FormLabel>
                  <FormInput required value={chapelForm.next_of_kin_name} onChange={(e) => setChapelForm((p) => ({ ...p, next_of_kin_name: e.target.value }))} placeholder="e.g. Mary Wanjiku" />
                </FormGroup>
                <FormGroup>
                  <FormLabel>Relationship</FormLabel>
                  <FormInput value={chapelForm.next_of_kin_relationship} onChange={(e) => setChapelForm((p) => ({ ...p, next_of_kin_relationship: e.target.value }))} placeholder="e.g. Daughter" />
                </FormGroup>
              </FormRow>
              <FormRow>
                <FormGroup>
                  <FormLabel>Phone number</FormLabel>
                  <FormInput type="tel" required value={chapelForm.next_of_kin_phone} onChange={(e) => setChapelForm((p) => ({ ...p, next_of_kin_phone: e.target.value }))} placeholder="e.g. 0712 345 678" />
                </FormGroup>
                <FormGroup>
                  <FormLabel>Email (optional)</FormLabel>
                  <FormInput type="email" value={chapelForm.next_of_kin_email} onChange={(e) => setChapelForm((p) => ({ ...p, next_of_kin_email: e.target.value }))} placeholder="e.g. mary@example.com" />
                </FormGroup>
              </FormRow>

              <ChapelExtensionRow>
                <span>Need extra time?<small>2-hour extension</small></span>
                <input
                  type="checkbox"
                  checked={Boolean(chapelForm.extension_enabled)}
                  onChange={(e) => setChapelForm((p) => ({ ...p, extension_enabled: e.target.checked }))}
                  aria-label="Add a two-hour chapel extension"
                />
              </ChapelExtensionRow>
              {chapelForm.extension_enabled && (
                <p style={{ margin: '-6px 0 16px', color: '#8b7a68', fontSize: 12 }}>
                  A 2-hour extension will be added to the standard 1-hour booking.
                </p>
              )}

              <ChapelSectionDivider>Message to next of kin</ChapelSectionDivider>
              <ChapelMessagePreview>
                <div className="preview-label">Message preview · not sent automatically</div>
                {chapelMessagePreview}
                <div className="preview-note">
                  Recipient: {chapelForm.next_of_kin_name || 'next of kin'}{chapelForm.next_of_kin_phone ? ` · ${chapelForm.next_of_kin_phone}` : ''}
                </div>
              </ChapelMessagePreview>

              <details style={{ marginTop: 18 }}>
                <summary style={{ cursor: 'pointer', color: '#29415e', fontSize: 12, fontWeight: 700 }}>Additional booking details</summary>
                <div style={{ marginTop: 14 }}>
                  <FormRow>
                    <FormGroup>
                      <FormLabel>Chapel / room</FormLabel>
                      <FormInput value={chapelForm.chapel_name} onChange={(e) => setChapelForm((p) => ({ ...p, chapel_name: e.target.value }))} placeholder="Main Chapel" />
                    </FormGroup>
                    <FormGroup>
                      <FormLabel>Viewing location</FormLabel>
                      <FormInput value={chapelForm.location} onChange={(e) => setChapelForm((p) => ({ ...p, location: e.target.value }))} placeholder="Viewing Room A" />
                    </FormGroup>
                  </FormRow>
                  <FormRow>
                    <FormGroup>
                      <FormLabel>Audience</FormLabel>
                      <FormSelect value={chapelForm.audience} onChange={(e) => setChapelForm((p) => ({ ...p, audience: e.target.value }))}>
                        <option value="private">Private / family</option><option value="public">Open to all</option>
                      </FormSelect>
                    </FormGroup>
                    <FormGroup>
                      <FormLabel>Officiant</FormLabel>
                      <FormInput value={chapelForm.officiant} onChange={(e) => setChapelForm((p) => ({ ...p, officiant: e.target.value }))} />
                    </FormGroup>
                  </FormRow>
                  <FormRow>
                    <FormGroup><FormLabel>Expected attendees</FormLabel><FormInput type="number" min="0" value={chapelForm.expected_attendees} onChange={(e) => setChapelForm((p) => ({ ...p, expected_attendees: e.target.value }))} /></FormGroup>
                    <FormGroup><FormLabel>Attendee limit</FormLabel><FormInput type="number" min="0" value={chapelForm.attendee_limit} onChange={(e) => setChapelForm((p) => ({ ...p, attendee_limit: e.target.value }))} /></FormGroup>
                  </FormRow>
                  <FormGroup style={{ marginBottom: 0 }}>
                    <FormLabel>Notes</FormLabel>
                    <TextArea style={{ minHeight: 70 }} value={chapelForm.notes} onChange={(e) => setChapelForm((p) => ({ ...p, notes: e.target.value }))} />
                  </FormGroup>
                </div>
              </details>
              {chapelError && <FormError role="alert">{chapelError}</FormError>}
            </ModalBody>
            <ModalFooter style={{ padding: '14px 28px', borderTop: '1px solid #e8e4de', background: '#fff' }}>
              <Btn type="button" onClick={() => {
                setEditingChapel(null);
                setChapelError('');
                setChapelForm({
                  ...emptyChapelForm,
                  booking_date: todayKey(),
                  next_of_kin_name: nextOfKin?.full_name || nextOfKin?.name || '',
                  next_of_kin_relationship: nextOfKin?.relationship || '',
                  next_of_kin_phone: nextOfKin?.contact || nextOfKin?.phone || nextOfKin?.phone_number || '',
                  next_of_kin_email: nextOfKin?.email || nextOfKin?.email_address || '',
                });
              }}>Clear</Btn>
              <Btn type="submit" $primary disabled={chapelSaving}>
                <i className="fas fa-check"></i> {chapelSaving ? 'Saving…' : editingChapel ? 'Save changes' : 'Book chapel'}
              </Btn>
            </ModalFooter>
          </form>
        </ModalBox>
      </ModalOverlay>

      {/* Modal: Attach Coffin */}
      <ModalOverlay $open={modal === 'coffin'} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <ModalBox role="dialog">
          <ModalHead>
            <h3>Attach Coffin</h3>
            <ModalClose onClick={closeModal}><i className="fas fa-times"></i></ModalClose>
          </ModalHead>
          <ModalBody>
            <FormGroup>
              <FormLabel>Search Coffin</FormLabel>
              <FormInput placeholder="Search by name, type, or ID..." />
            </FormGroup>
            <FormGroup>
              <FormLabel>Coffin Type</FormLabel>
              <FormSelect>
                <option>Casket — Premium</option>
                <option>Casket — Standard</option>
                <option>Coffin — Veneer</option>
                <option>Coffin — Particle Board</option>
                <option>Custom</option>
              </FormSelect>
            </FormGroup>
            <FormGroup style={{ marginBottom: 0 }}>
              <FormLabel>Notes</FormLabel>
              <TextArea style={{ minHeight: 60 }} placeholder="Any special requirements..." />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Btn onClick={closeModal}>Cancel</Btn>
            <Btn $primary onClick={() => { closeModal(); showToast('success', 'Coffin attached'); }}>
              <i className="fas fa-link"></i> Attach
            </Btn>
          </ModalFooter>
        </ModalBox>
      </ModalOverlay>

      {/* Modal: Attach Hearse */}
      <ModalOverlay $open={modal === 'hearse'} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <ModalBox role="dialog">
          <ModalHead>
            <h3>Attach Hearse</h3>
            <ModalClose onClick={closeModal}><i className="fas fa-times"></i></ModalClose>
          </ModalHead>
          <ModalBody>
            <FormGroup>
              <FormLabel>Search Hearse</FormLabel>
              <FormInput placeholder="Search by vehicle, driver, or ID..." />
            </FormGroup>
            <FormGroup>
              <FormLabel>Vehicle Type</FormLabel>
              <FormSelect>
                <option>Mercedes-Benz — Executive</option>
                <option>Mercedes-Benz — Standard</option>
                <option>Toyota — Premium</option>
                <option>Van — Multi-purpose</option>
              </FormSelect>
            </FormGroup>
            <FormGroup style={{ marginBottom: 0 }}>
              <FormLabel>Notes</FormLabel>
              <TextArea style={{ minHeight: 60 }} placeholder="Route or special requirements..." />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Btn onClick={closeModal}>Cancel</Btn>
            <Btn $primary onClick={() => { closeModal(); showToast('success', 'Hearse attached'); }}>
              <i className="fas fa-link"></i> Attach
            </Btn>
          </ModalFooter>
        </ModalBox>
      </ModalOverlay>

      {/* Modal: Add Clothing Item */}
      <ModalOverlay $open={modal === 'clothing'} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <ModalBox role="dialog">
          <ModalHead>
            <h3>Add Clothing / Item</h3>
            <ModalClose onClick={closeModal}><i className="fas fa-times"></i></ModalClose>
          </ModalHead>
          <ModalBody>
            <FormGroup>
              <FormLabel>Category</FormLabel>
              <FormSelect
                value={clothForm.category}
                onChange={(e) => setClothForm(prev => ({ ...prev, category: e.target.value }))}
              >
                <option value="clothing">Clothing</option>
                <option value="footwear">Footwear</option>
                <option value="accessory">Accessory</option>
                <option value="jewelry">Jewelry / Watch</option>
                <option value="personal">Personal Item</option>
              </FormSelect>
            </FormGroup>
            <FormGroup>
              <FormLabel>Item Description</FormLabel>
              <FormInput
                placeholder="e.g., White dress shirt, Size L"
                value={clothForm.name}
                onChange={(e) => setClothForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </FormGroup>
            <FormRow>
              <FormGroup>
                <FormLabel>Dropped Off By</FormLabel>
                <FormInput
                  placeholder="Name"
                  value={clothForm.by}
                  onChange={(e) => setClothForm(prev => ({ ...prev, by: e.target.value }))}
                />
              </FormGroup>
              <FormGroup>
                <FormLabel>Date Received</FormLabel>
                <FormInput
                  type="date"
                  value={clothForm.date}
                  onChange={(e) => setClothForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </FormGroup>
            </FormRow>
            <FormGroup>
              <FormLabel>Condition</FormLabel>
              <FormSelect
                value={clothForm.condition}
                onChange={(e) => setClothForm(prev => ({ ...prev, condition: e.target.value }))}
              >
                <option>New</option>
                <option>Good</option>
                <option>Worn</option>
                <option>Needs Cleaning</option>
              </FormSelect>
            </FormGroup>
            <FormGroup style={{ marginBottom: 0 }}>
              <FormLabel>Notes</FormLabel>
              <FormInput
                placeholder="Any additional notes..."
                value={clothForm.notes}
                onChange={(e) => setClothForm(prev => ({ ...prev, notes: e.target.value }))}
              />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Btn onClick={closeModal}>Cancel</Btn>
            <Btn $primary onClick={addClothingItem}>
              <i className="fas fa-plus"></i> Add Item
            </Btn>
          </ModalFooter>
        </ModalBox>
      </ModalOverlay>

      {/* Toast Notifications */}
      {showCoffinPicker && (
        <CoffinSelectionModal
          deceasedId={d.deceased_id || d.deceasedId || d.id}
          deceasedData={d}
          onClose={() => setShowCoffinPicker(false)}
          onSelectCoffin={(result) => {
            const linked = result?.assignment || result?.data?.assignment || result?.data || result || {};
            const coffinName = displayText(linked.coffin_name) || displayText(linked.name) || displayText(linked.coffin?.name);
            const rawPrice = linked.price ?? linked.coffin?.price;
            const price = Number(rawPrice);
            setAssignedCoffin({
              coffin_name: coffinName,
              price: Number.isFinite(price) ? price : null,
              color: linked.color || linked.coffin?.color || '',
              size: linked.size || linked.coffin?.size || '',
              rfid: linked.rfid || '',
              status: 'Assigned',
              assigned_date: linked.assigned_date || linked.assignment_date || new Date().toISOString(),
            });
            setShowCoffinPicker(false);
            showToast('success', 'Coffin booking attached to this deceased');
          }}
        />
      )}
      {hearseModalOpen && (
        <BookNewHearseModal
          open={hearseModalOpen}
          profileMode
          editingBooking={editingHearseBooking}
          hearses={hearseFleet}
          branches={hearseBranches}
          deceasedId={deceasedRecordId || ''}
          deceasedName={d.full_name || d.name || ''}
          initialClientName={nextOfKin?.full_name || nextOfKin?.name || d.contact_person || d.full_name || d.name || ''}
          initialClientPhone={nextOfKin?.contact || nextOfKin?.phone || nextOfKin?.phone_number || nextOfKin?.tel_number || d.phone_number || d.tel_number || ''}
          showToast={(message, type) => showToast(type === 'success' ? 'success' : 'error', message)}
          onClose={() => { setHearseModalOpen(false); setEditingHearseBooking(null); }}
          onCreated={async () => { await fetchHearseBookings(); setHearseModalOpen(false); }}
          onUpdated={async () => { await fetchHearseBookings(); setHearseModalOpen(false); setEditingHearseBooking(null); }}
        />
      )}
      <ToastContainer>
        {toasts.map(t => (
          <Toast key={t.id} $out={t.out}>
            <i className={`fas ${TOAST_ICONS[t.type] || 'fa-info-circle'}`} style={{ color: t.type === 'success' ? '#059669' : t.type === 'error' ? '#ef4444' : '#2563eb' }}></i>
            <span>{t.msg}</span>
          </Toast>
        ))}
      </ToastContainer>
    </Wrapper>
  );
};

export default BookingsTab;
