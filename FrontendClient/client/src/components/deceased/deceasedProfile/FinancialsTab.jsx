import { getTenantSlug, getAuthToken } from '../../../utils/globalAuth';
import { todayKey } from '../../../utils/dates/parseDates';
import { getCareChargeSummary } from './theme';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { showToast } from '../../../utils/toast';
import { resolveTenantBranding } from '../../../utils/tenantResolver/tenantBranding';
import { useTenantStore } from '../../../modules/seo/useTenantStore';
import env from '../../../utils/config/env';
import axios from 'axios';
import bwipjs from '@bwip-js/browser';
import { QRCodeSVG } from 'qrcode.react';
import DeceasedStkPushModal from '../DeceasedStkPushModal';

// ── Icons ──────────────────────────────────────────────────────────────────
const Ico = ({ d, w = 15, sw = 1.8, style }) => (
  <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
    <path d={d} />
  </svg>
);
const IcoCard = (p) => <Ico {...p} d="M2 5h20v14H2z M2 10h20" />;
const IcoReceipt = (p) => <Ico {...p} d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3z M9 8h6 M9 12h6" />;
const IcoPrinter = (p) => <Ico {...p} d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v8H6z" />;
const IcoPlus = (p) => <Ico {...p} d="M12 5v14M5 12h14" sw={2.4} />;
const IcoClose = (p) => <Ico {...p} d="M18 6 6 18M6 6l12 12" />;
const IcoTrash = (p) => <Ico {...p} d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />;
const IcoList = (p) => <Ico {...p} d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />;

const QuotationBarcode = ({ value }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    try {
      bwipjs.toCanvas(canvasRef.current, {
        bcid: 'code128',
        text: String(value || 'QUOTATION').replace(/[^A-Za-z0-9-]/g, '') || 'QUOTATION',
        scale: 2,
        height: 8,
        includetext: false,
        paddingwidth: 0,
        paddingheight: 0,
      });
    } catch (error) {
      console.error('Quotation barcode generation failed:', error);
    }
  }, [value]);
  return <canvas ref={canvasRef} aria-label={`Quotation barcode ${value}`} />;
};

// ── Design system ──────────────────────────────────────────────────────────
const FX_CSS = `
.fx-root{
  --ink:#15171A; --bone:#FAF8F4; --white:#FFFFFF;
  --line:#E4E0D8; --line-strong:#9A938A;
  --brass:#A98F6E; --verdigris:#2E7D6B;
  --green:#22C55E; --red:#B03A2E; --gray:#A8A29E;
  --muted:#8A857C; --pen:#2A3670;
  --maroon:#722F37; --maroon-dark:#5C242B;
  --pine:#1A2A27; --pine-light:#24352F; --cream:#E9EBDD;
  --fx-serif:'Cormorant Garamond', Georgia, 'Times New Roman', serif;
  --fx-sans: 'Saira', 'Segoe UI', system-ui, Roboto, Arial, sans-serif;
  --fx-mono: ui-monospace, 'Cascadia Mono', Consolas, 'Courier New', monospace;
  color: var(--ink); font-family: var(--fx-sans); line-height: 1.5;
  -webkit-font-smoothing: antialiased; overflow-wrap: anywhere;
  background: #ffffff;
  padding: 18px;
  border-radius: 10px;
}
.fx-root *, .fx-root *::before, .fx-root *::after{ box-sizing: border-box; }
.fx-root img{ max-width:100%; display:block; }
.fx-root button{ cursor:pointer; background:none; border:0; font:inherit; color:inherit; }
.fx-root input, .fx-root select, .fx-root textarea{ font:inherit; color:inherit; }
.fx-root :focus-visible{ outline:2px solid var(--verdigris); outline-offset:2px; border-radius:4px; }
.fx-hidden{ display:none !important; }
.fx-mono{ font-family:var(--fx-mono); }

.fx-topbar{ background: var(--white); border:1px solid var(--line); border-radius:8px; margin-bottom:20px; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }
.fx-tabs{ display:flex; gap:4px; overflow-x:auto; flex:1; min-width:0; scrollbar-width:none; }
.fx-tabs::-webkit-scrollbar{ display:none; }
.fx-tab{ display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:5px; font-size:.78rem; font-weight:600; color:var(--muted); white-space:nowrap; transition:all .15s; }
.fx-tab:hover{ color:var(--ink); }
.fx-tab.active{ background:var(--ink); color:var(--bone); }
.fx-topbar-side{ display:flex; align-items:center; gap:8px; flex:none; }
.fx-seg{ display:inline-flex; background:var(--bone); border:1px solid var(--line); padding:3px; border-radius:6px; gap:2px; }
.fx-seg button{ padding:4px 10px; border-radius:4px; font-size:.7rem; font-weight:600; color:var(--muted); font-family:var(--fx-mono); letter-spacing:.06em; transition:.15s; }
.fx-seg button.on{ background:var(--ink); color:var(--bone); }
.fx-chip{ font-family:var(--fx-mono); font-size:.68rem; font-weight:600; padding:4px 10px; border-radius:4px; border:1px solid var(--line); color:var(--muted); background:var(--bone); white-space:nowrap; letter-spacing:.05em; }
.fx-chip.ok{ background: rgba(34,197,94,.08); color:#15803D; border-color: rgba(34,197,94,.3); }
.fx-chip.due{ background: rgba(176,58,46,.06); color:var(--red); border-color: rgba(176,58,46,.25); }

.fx-panel{ display:none; }
.fx-panel.active{ display:block; animation:fxFade .25s ease; }
@keyframes fxFade { from{ opacity:0; transform:translateY(6px); } to{ opacity:1; transform:none; } }

.fx-section-head{ display:flex; align-items:center; gap:12px; margin-bottom:18px; padding:10px 18px; background:var(--ink); border-radius:4px; }
.fx-section-num{ font-family:var(--fx-mono); font-size:.66rem; color:rgba(250,248,244,.4); font-weight:700; }
.fx-section-title{ margin:0; font-family:var(--fx-mono); font-size:.72rem; font-weight:500; letter-spacing:.1em; text-transform:uppercase; color:var(--bone); }

.fx-card{ background:var(--white); border:1px solid var(--line); border-radius:6px; margin-bottom:16px; overflow:hidden; }
.fx-card-body{ padding:18px 20px; }
.fx-card-title{ font-size:.9rem; font-weight:700; margin:0 0 4px; display:flex; align-items:center; gap:8px; color:var(--ink); }
.fx-card-sub{ font-size:.76rem; color:var(--muted); margin:0 0 14px; line-height:1.5; }
.fx-card-head{ display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:14px; }

.fx-btn{ display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 14px; border-radius:4px; font-size:.76rem; font-weight:600; font-family:var(--fx-sans); letter-spacing:.05em; text-transform:uppercase; border:1px solid transparent; white-space:nowrap; transition:all .15s ease; }
.fx-btn:disabled{ opacity:.55; cursor:not-allowed; }
.fx-btn-primary{ background:var(--maroon); color:var(--bone); border-color:var(--maroon); }
.fx-btn-primary:hover:not(:disabled){ background:var(--maroon-dark); }
.fx-btn-ink{ background:var(--ink); color:var(--bone); border-color:var(--ink); }
.fx-btn-ink:hover:not(:disabled){ background:#2a2d33; }
.fx-btn-ghost{ background:transparent; color:var(--ink); border-color:var(--pine); }
.fx-btn-ghost:hover:not(:disabled){ background:var(--pine); color:var(--bone); }
.fx-icon-btn{ width:28px; height:28px; display:grid; place-items:center; border-radius:4px; color:var(--muted); transition:.15s; }
.fx-icon-btn:hover:not(:disabled){ background:rgba(176,58,46,.08); color:var(--red); }
.fx-icon-btn:disabled{ opacity:.4; cursor:not-allowed; }

.fx-field label{ display:block; font-size:.62rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; color:var(--brass); margin-bottom:5px; }
.fx-input{ width:100%; padding:8px 10px; border:none; border-bottom:1px dashed var(--line-strong); border-radius:0; background:transparent; font-size:.85rem; color:var(--ink); transition:border-color .15s; }
.fx-input::placeholder{ color:#b9b4aa; }
.fx-input:focus{ outline:none; border-bottom:1px solid var(--verdigris); }
.fx-root select.fx-input{ appearance:none; -webkit-appearance:none; padding-right:26px; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='7' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5 11 1.5' stroke='%238A857C' stroke-width='1.8' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 6px center; }
.fx-form-grid{ display:grid; grid-template-columns:1fr 1fr; gap:14px 18px; }
.fx-form-grid .fx-full{ grid-column:1/-1; }

.fx-table{ width:100%; border-collapse:collapse; font-size:.85rem; }
.fx-table thead th{ text-align:left; font-family:var(--fx-mono); font-size:.6rem; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); padding:8px 10px; background:var(--bone); border-bottom:1.5px solid var(--ink); white-space:nowrap; }
.fx-table thead th.num, .fx-table thead th.amt{ text-align:right; }
.fx-table tbody td{ padding:10px 10px; border-bottom:1px solid var(--line); vertical-align:top; font-size:.83rem; }
.fx-table tbody tr:last-child td{ border-bottom:none; }
.fx-table td.num{ width:32px; font-family:var(--fx-mono); font-size:.68rem; color:var(--brass); font-weight:700; }
.fx-table td.amt{ text-align:right; font-family:var(--fx-mono); font-weight:600; white-space:nowrap; color:var(--ink); }
.fx-table .item-main{ font-weight:600; color:var(--ink); }
.fx-table .item-sub{ display:block; font-size:.73rem; color:var(--muted); font-weight:400; margin-top:1px; }
.fx-empty{ text-align:center; padding:36px 16px; color:var(--muted); font-size:.85rem; }

.fx-pill{ display:inline-block; font-family:var(--fx-mono); font-size:.64rem; font-weight:700; letter-spacing:.06em; text-transform:uppercase; padding:2px 8px; border-radius:3px; white-space:nowrap; }
.fx-pill-cash{ background: rgba(169,143,110,.12); color:var(--brass); }
.fx-pill-mpesa{ background: rgba(46,125,107,.1); color:var(--verdigris); }
.fx-pill-card{ background: rgba(42,54,112,.08); color:var(--pen); }
.fx-pill-bank{ background: rgba(42,54,112,.08); color:var(--pen); }
.fx-pill-insurance{ background: rgba(176,58,46,.08); color:var(--red); }

.fx-picker{ border:1px solid var(--line); border-radius:6px; overflow:hidden; margin-bottom:16px; background:var(--white); }
.fx-pick{ display:grid; grid-template-columns:22px 1fr auto; align-items:flex-start; gap:14px; padding:14px 16px; border-bottom:1px solid var(--line); transition:background .15s; }
.fx-pick:last-child{ border-bottom:none; }
.fx-pick.on{ background: rgba(46,125,107,.04); }
.fx-pick.waived{ background: rgba(168,162,158,.06); }
.fx-pick.added{ background: rgba(21,23,26,.04); opacity:.7; }
.fx-pick-check{ appearance:none; -webkit-appearance:none; width:20px; height:20px; margin-top:2px; border:1.5px solid var(--ink); border-radius:3px; background:var(--white); cursor:pointer; position:relative; flex:none; }
.fx-pick-check:hover{ border-color:var(--verdigris); }
.fx-pick-check:checked{ background:var(--verdigris); border-color:var(--verdigris); }
.fx-pick-check:checked::after{ content:''; position:absolute; left:6px; top:2px; width:5px; height:10px; border:solid var(--bone); border-width:0 2.5px 2.5px 0; transform:rotate(45deg); }
.fx-pick-check:disabled{ cursor:not-allowed; opacity:.4; }
.fx-pick-body{ min-width:0; }
.fx-pick-title{ font-weight:700; font-size:.9rem; color:var(--ink); display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
.fx-pick-desc{ font-size:.75rem; color:var(--muted); margin-top:2px; line-height:1.45; }
.fx-pick-amt{ font-family:var(--fx-mono); font-weight:700; font-size:.85rem; color:var(--ink); text-align:right; white-space:nowrap; padding-top:2px; }
.fx-pick.waived .fx-pick-amt{ color:var(--gray); }
.fx-pick.waived .fx-pick-amt s{ color:var(--gray); }
.fx-pick.off .fx-pick-amt{ color:var(--gray); }
.fx-pick.added .fx-pick-amt{ color:var(--muted); font-style:italic; font-weight:600; }
.fx-free{ color:var(--verdigris); font-weight:700; font-size:.7rem; margin-left:6px; }
.fx-qty-chip{ font-family:var(--fx-mono); font-size:.66rem; color:var(--pen); background:rgba(42,54,112,.06); padding:1px 6px; border-radius:3px; font-weight:700; }
.fx-waived-chip{ font-size:.64rem; font-weight:700; color:var(--gray); letter-spacing:.08em; text-transform:uppercase; margin-left:4px; }
.fx-added-chip{ font-size:.6rem; font-weight:700; color:var(--white); background:var(--verdigris); letter-spacing:.08em; text-transform:uppercase; padding:1px 6px; border-radius:3px; margin-left:4px; }

.fx-tier-block{ margin-top:10px; padding:10px 12px; background:var(--bone); border-radius:5px; border:1px solid var(--line); }
.fx-tier-label{ font-family:var(--fx-mono); font-size:.6rem; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:var(--brass); margin-bottom:8px; }
.fx-tier-row{ display:grid; grid-template-columns:repeat(auto-fit,minmax(110px,1fr)); gap:6px; }
.fx-tier-opt{ padding:8px 10px; border:1px solid var(--line); border-radius:4px; background:var(--white); cursor:pointer; transition:all .15s; }
.fx-tier-opt:hover{ border-color:var(--brass); }
.fx-tier-opt.active{ border-color:var(--verdigris); background:rgba(46,125,107,.06); box-shadow:0 0 0 1px var(--verdigris) inset; }
.fx-tier-name{ font-size:.72rem; font-weight:700; color:var(--ink); }
.fx-tier-amount{ font-family:var(--fx-mono); font-size:.7rem; color:var(--muted); margin-top:3px; }
.fx-tier-note{ font-size:.72rem; color:var(--muted); margin-top:8px; font-style:italic; }

.fx-custom-inline{ display:flex; align-items:center; gap:8px; margin-top:6px; }
.fx-custom-label{ font-family:var(--fx-mono); font-size:.6rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; color:var(--brass); min-width:80px; }
.fx-custom-input{ flex:0 0 130px; border:none; outline:none; background:transparent; border-bottom:1px dashed var(--line-strong); padding:2px 4px; font-family:var(--fx-sans); font-size:.85rem; color:var(--pen); font-weight:600; }
.fx-custom-input:focus{ border-bottom:1px solid var(--verdigris); }

.fx-days-input{ width:60px; border:none; outline:none; background:transparent; border-bottom:1px dashed var(--line-strong); padding:2px 4px; font-family:var(--fx-mono); font-size:.95rem; font-weight:700; color:var(--pen); text-align:center; }
.fx-days-input:focus{ border-bottom:1px solid var(--verdigris); }

.fx-waiver-banner{ display:flex; align-items:flex-start; gap:12px; padding:14px 16px; background:rgba(46,125,107,.05); border:1px solid rgba(46,125,107,.25); border-radius:6px; margin-bottom:14px; cursor:pointer; user-select:none; transition:background .15s; }
.fx-waiver-banner:hover{ background:rgba(46,125,107,.09); }
.fx-waiver-banner input{ appearance:none; -webkit-appearance:none; width:20px; height:20px; margin-top:1px; border:1.5px solid var(--verdigris); border-radius:3px; background:var(--white); cursor:pointer; position:relative; flex:none; }
.fx-waiver-banner input:checked{ background:var(--verdigris); }
.fx-waiver-banner input:checked::after{ content:''; position:absolute; left:6px; top:2px; width:5px; height:10px; border:solid var(--bone); border-width:0 2.5px 2.5px 0; transform:rotate(45deg); }
.fx-waiver-title{ font-weight:700; color:var(--verdigris); font-size:.85rem; }
.fx-waiver-desc{ font-size:.75rem; color:var(--muted); margin-top:3px; line-height:1.5; }

.fx-stats{ display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:18px; }
.fx-stat{ position:relative; overflow:hidden; padding:16px 17px 15px; border:1px solid #e7e8e4; border-radius:11px; background:linear-gradient(155deg,#fff 0%,#fbfcfb 100%); box-shadow:0 3px 12px rgba(21,23,26,.055); transition:transform .16s ease, box-shadow .16s ease; }
.fx-stat:hover{ transform:translateY(-2px); box-shadow:0 7px 18px rgba(21,23,26,.09); }
.fx-stat::before{ content:''; position:absolute; inset:0 0 auto; height:3px; background:var(--verdigris); }
.fx-stat-total::before{ background:var(--maroon); }
.fx-stat-count::before{ background:var(--pen); }
.fx-stat-largest::before{ background:var(--brass); }
.fx-stat-paid::before{ background:#16a34a; }
.fx-stat-balance::before{ background:var(--red); }
.fx-stat-label{ font-family:var(--fx-mono); font-size:.6rem; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); }
.fx-stat-val{ font-family:var(--fx-mono); font-size:clamp(1.05rem,1.4vw,1.3rem); font-weight:700; margin-top:6px; color:var(--ink); }
.fx-stat-sub{ font-size:.72rem; color:var(--muted); margin-top:3px; }
.fx-stat-balance.due{ background:linear-gradient(155deg,#fff 0%,#fff8f6 100%); border-color:#f0d7d1; }
.fx-stat-paid.settled,.fx-stat-balance.settled{ color:#fff; border-color:#15803d; background:linear-gradient(145deg,#15803d 0%,#16a34a 100%); box-shadow:0 6px 16px rgba(22,163,74,.2); }
.fx-stat-paid.settled::before,.fx-stat-balance.settled::before{ background:rgba(255,255,255,.55); }
.fx-stat-paid.settled .fx-stat-label,.fx-stat-paid.settled .fx-stat-val,.fx-stat-paid.settled .fx-stat-sub,
.fx-stat-balance.settled .fx-stat-label,.fx-stat-balance.settled .fx-stat-val,.fx-stat-balance.settled .fx-stat-sub{ color:#fff; }
.fx-payment-actions{ display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; }
.fx-payment-link-qr{ display:grid; justify-items:center; gap:12px; padding:16px; border:1px solid var(--line); border-radius:8px; background:#fff; }
.fx-payment-link-qr svg{ max-width:100%; height:auto; }
.fx-payment-link-url{ display:flex; gap:8px; align-items:center; }
.fx-payment-link-url .fx-input{ min-width:0; flex:1; font-size:.72rem; }
.fx-payment-link-note{ margin:0; color:var(--muted); font-size:.76rem; text-align:center; }
.fx-statement-wrap{ max-width:900px; margin:0 auto; }
.fx-statement{ background:var(--white); position:relative; overflow:hidden; box-shadow:0 2px 18px rgba(21,23,26,.08); border:1px solid var(--line); }
.fx-watermark{ position:absolute; top:50%; left:50%; transform:translate(-50%,-50%) rotate(-35deg); font-family:Georgia, 'Times New Roman', serif; font-weight:800; font-size:clamp(2.4rem,8vw,6rem); letter-spacing:.2em; text-transform:uppercase; white-space:nowrap; color:rgba(21,23,26,.022); pointer-events:none; z-index:0; }
.fx-stmt-content{ position:relative; z-index:1; }

.fx-masthead{ padding:2.2rem clamp(20px,4vw,48px) 1.4rem; border-bottom:1px solid var(--line); }
.fx-mast-main{ display:flex; gap:2rem; justify-content:space-between; flex-wrap:wrap; }
.fx-mast-left{ flex:1 1 340px; min-width:0; }
.fx-mast-right{ flex:0 1 auto; min-width:200px; display:flex; flex-direction:column; align-items:flex-end; gap:1.1rem; }
.fx-letterhead-name{ margin:0; font-size:clamp(1rem,2.4vw,1.25rem); font-weight:700; letter-spacing:.03em; text-transform:uppercase; line-height:1.35; }
.fx-sec-label{ display:block; font-family:var(--fx-mono); font-size:.58rem; font-weight:700; letter-spacing:.22em; text-transform:uppercase; color:var(--brass); margin:1.2rem 0 .45rem; }
.fx-fac-line{ display:flex; align-items:center; gap:.5rem; font-size:.8rem; color:var(--ink); margin:.25rem 0; }
.fx-fac-line svg{ flex:none; color:var(--brass); }
.fx-date-block, .fx-verify-block{ text-align:right; }
.fx-mast-label{ font-family:var(--fx-mono); font-size:.58rem; font-weight:700; letter-spacing:.2em; text-transform:uppercase; color:var(--muted); }
.fx-mast-value{ font-size:.92rem; font-weight:600; margin-top:.25rem; }
.fx-mast-admno{ font-family:var(--fx-mono); font-size:1.1rem; font-weight:700; letter-spacing:.14em; margin-top:.25rem; }

.fx-branches{ display:grid; grid-template-columns:1fr 1fr 1fr; border-bottom:1px solid var(--line); background:var(--bone); }
.fx-branch{ padding:.8rem 1rem; font-family:var(--fx-mono); font-size:.58rem; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); line-height:1.8; text-align:center; }
.fx-branch + .fx-branch{ border-left:1px solid var(--line); }
.fx-branch b{ color:var(--ink); display:block; letter-spacing:.1em; }

.fx-stmt-body{ padding:2rem clamp(20px,4vw,48px) 1.5rem; }
.fx-stmt-title{ margin:0 0 4px; font-size:1.1rem; font-weight:700; letter-spacing:.02em; color:var(--ink); }
.fx-stmt-sub{ font-family:var(--fx-mono); font-size:.62rem; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); margin-bottom:18px; }

.fx-mem{ text-align:center; padding:18px 0; border-top:1px solid var(--line); border-bottom:1px solid var(--line); margin-bottom:22px; }
.fx-mem-label{ font-family:var(--fx-mono); font-size:.6rem; letter-spacing:.3em; text-transform:uppercase; color:var(--brass); margin-bottom:8px; }
.fx-mem-name{ font-family:var(--fx-serif); font-size:1.75rem; font-weight:500; color:var(--ink); }
.fx-mem-dates{ font-family:var(--fx-serif); font-style:italic; font-size:1rem; color:var(--muted); margin-top:2px; }

.fx-summary{ margin-left:auto; width:min(340px,100%); margin-top:18px; }
.fx-summary-row{ display:flex; justify-content:space-between; padding:7px 0; font-size:.85rem; border-bottom:1px solid var(--line); }
.fx-summary-row:last-child{ border-bottom:none; }
.fx-summary-row .val{ font-family:var(--fx-mono); font-weight:600; color:var(--ink); }
.fx-summary-row.total{ border-top:1.5px solid var(--ink); border-bottom:none; margin-top:6px; padding-top:12px; font-weight:800; font-size:.95rem; }
.fx-summary-row.total .val{ font-size:1.15rem; color:var(--maroon); }
.fx-summary-row.paid .val{ color:var(--verdigris); }
.fx-summary-row.balance{ border-top:1px solid var(--line); margin-top:4px; padding-top:10px; font-weight:700; }
.fx-summary-row.balance .val{ color:var(--maroon); }

.fx-paid-seal{ width:96px; height:96px; border:2px solid var(--verdigris); border-radius:50%; color:var(--verdigris); display:flex; align-items:center; justify-content:center; transform:rotate(-14deg); opacity:.85; flex:none; position:relative; margin-left:20px; }
.fx-paid-seal::before{ content:''; position:absolute; inset:5px; border:1px solid var(--verdigris); border-radius:50%; }
.fx-paid-seal-text{ font-family:var(--fx-sans); font-size:1.2rem; font-weight:700; letter-spacing:.12em; text-transform:uppercase; }

.fx-signatures{ display:grid; grid-template-columns:1fr 1fr; gap:2.4rem; margin-top:2.4rem; }
.fx-sig-block{ text-align:center; }
.fx-sig-line{ border-bottom:1px solid var(--ink); height:34px; margin-bottom:6px; }
.fx-sig-name{ font-family:var(--fx-serif); font-size:1rem; font-weight:500; }
.fx-sig-title{ font-family:var(--fx-mono); font-size:.6rem; text-transform:uppercase; letter-spacing:.15em; color:var(--muted); margin-top:3px; }

.fx-stmt-footer{ text-align:center; margin-top:2rem; padding-top:1.4rem; border-top:1px solid var(--line); }
.fx-stmt-quote{ font-family:var(--fx-serif); font-style:italic; font-size:1rem; color:var(--brass); margin-bottom:6px; }
.fx-stmt-note{ font-family:var(--fx-mono); font-size:.6rem; color:var(--muted); letter-spacing:.16em; text-transform:uppercase; }

.fx-quote-toolbar-side{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.fx-quote-mode{ display:flex; align-items:center; gap:3px; padding:3px; border:1px solid var(--line); border-radius:6px; background:var(--bone); }
.fx-quote-mode button{ padding:5px 9px; border-radius:4px; color:var(--muted); font-size:.68rem; font-weight:700; white-space:nowrap; }
.fx-quote-mode button.active{ background:var(--white); color:var(--maroon); box-shadow:0 1px 3px rgba(21,23,26,.12); }
.fx-quote-layout{ display:grid; grid-template-columns:minmax(0,1.35fr) minmax(280px,.65fr); gap:16px; align-items:start; }
.fx-quotation{ max-width:1000px; width:100%; margin:0 auto; padding:0; overflow:hidden; border:1px solid var(--line); border-radius:18px; background:#fff; box-shadow:0 12px 30px rgba(21,23,26,.08); color:#2e2e2e; font-family:Georgia,'Times New Roman',serif; }
.fx-quote-header{ display:flex; justify-content:space-between; gap:20px; align-items:center; padding:1.5rem clamp(20px,4vw,40px); background:#fff; border-bottom:1px dashed #4A0E0E; }
.fx-quote-brand{ display:flex; align-items:center; gap:18px; min-width:0; }
.fx-quote-mark{ position:relative; flex:none; width:60px; height:60px; display:grid; place-items:center; border:0; color:#4A0E0E; font-size:1.6rem; font-weight:700; }
.fx-quote-mark img{ position:absolute; inset:0; width:100%; height:100%; object-fit:contain; background:#fff; }
.fx-quote-brand-name{ margin:0; padding-bottom:4px; border-bottom:1px dashed #4A0E0E; color:#4A0E0E; font-size:1.25rem; font-weight:400; letter-spacing:2px; text-transform:uppercase; line-height:1.35; }
.fx-quote-brand-meta{ margin-top:4px; color:#8a7e6e; font-size:.66rem; letter-spacing:2px; line-height:1.5; text-transform:uppercase; }
.fx-quote-doc-ref{ flex:none; color:#4A0E0E; font-family:var(--fx-mono); font-size:.68rem; letter-spacing:.12em; text-align:right; }
.fx-quote-content{ padding:2rem clamp(20px,4vw,40px) 1.5rem; background:#fff; }
.fx-quote-info-grid{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:22px; margin-bottom:24px; padding-bottom:18px; border-bottom:1px dashed var(--line); }
.fx-quote-info-block{ min-width:0; color:#2e2e2e; font-size:.8rem; line-height:1.65; overflow-wrap:anywhere; }
.fx-quote-info-block h3{ margin:0 0 7px; color:#4A0E0E; font-family:var(--fx-sans); font-size:.62rem; font-weight:700; letter-spacing:.13em; text-transform:uppercase; }
.fx-quote-info-block strong{ color:#0A192F; font-weight:700; }
.fx-quote-badge{ display:inline-block; margin-top:4px; padding:2px 10px; border:1px solid #4A0E0E; border-radius:20px; color:#4A0E0E; font-family:var(--fx-sans); font-size:.58rem; letter-spacing:.07em; text-transform:uppercase; }
.fx-quote-service-title{ margin:0 0 14px; padding-left:12px; border-left:3px solid #4A0E0E; color:#0A192F; font-family:var(--fx-sans); font-size:.88rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.fx-quote-table-wrap{ width:100%; overflow-x:auto; }
.fx-quote-table{ width:100%; border-collapse:collapse; font-size:.76rem; }
.fx-quote-table th{ padding:9px 7px; border-bottom:1px dashed #4A0E0E; color:#4A0E0E; font-family:var(--fx-sans); font-size:.58rem; font-weight:700; letter-spacing:.08em; text-align:left; text-transform:uppercase; }
.fx-quote-table th:nth-child(2),.fx-quote-table td:nth-child(2){ width:50px; text-align:center; }
.fx-quote-table th:nth-child(3),.fx-quote-table th:nth-child(4),.fx-quote-table td:nth-child(3),.fx-quote-table td:nth-child(4){ text-align:right; white-space:nowrap; }
.fx-quote-table td{ padding:10px 7px; border-bottom:1px solid var(--line); color:#2e2e2e; vertical-align:top; }
.fx-quote-table tr{ break-inside:avoid; }
.fx-quote-item-name{ color:#2e2e2e; font-weight:600; }
.fx-quote-item-description{ display:block; margin-top:3px; color:#8a7e6e; font-size:.68rem; font-style:italic; }
.fx-quote-summary-wrap{ display:flex; justify-content:space-between; align-items:flex-start; gap:18px; flex-wrap:wrap; margin:22px 0; padding:16px 0; background:#fff; }
.fx-quote-summary{ flex:2 1 280px; width:auto; margin:0; }
.fx-quote-summary-row{ display:flex; justify-content:space-between; gap:16px; padding:6px 0; color:#2e2e2e; font-size:.76rem; }
.fx-quote-summary-row strong{ color:#2e2e2e; font-family:var(--fx-mono); font-size:.72rem; white-space:nowrap; }
.fx-quote-summary-row.grand{ margin-top:6px; padding-top:10px; color:#320A0A; font-family:Georgia,'Times New Roman',serif; font-size:.95rem; font-weight:700; letter-spacing:.04em; }
.fx-quote-summary-row.grand strong{ color:#4A0E0E; font-size:.9rem; }
.fx-quote-summary-row.paid strong{ color:var(--verdigris); }
.fx-quote-summary-wrap .fx-quote-status{ padding:0; border:0; background:transparent; }
.fx-quote-summary-wrap .fx-quote-status.paid,.fx-quote-summary-wrap .fx-quote-status.partial{ background:transparent; }
.fx-quote-status{ display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border:1px solid var(--red); border-radius:20px; background:rgba(176,58,46,.06); color:var(--red); font-family:var(--fx-sans); font-size:.6rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.fx-quote-status::before{ width:7px; height:7px; border-radius:50%; background:currentColor; content:''; }
.fx-quote-status.paid{ border-color:var(--verdigris); background:rgba(46,125,107,.08); color:var(--verdigris); }
.fx-quote-status.partial{ border-color:#A98F6E; background:rgba(169,143,110,.08); color:#806948; }
.fx-quote-status-note{ align-self:center; color:#8a7e6e; font-family:var(--fx-sans); font-size:.65rem; }
.fx-quote-payment-qr{ display:flex; align-items:center; gap:16px; margin-top:18px; padding:14px; border:1px dashed #4A0E0E; border-radius:8px; background:#fff; font-family:var(--fx-sans); }
.fx-quote-payment-qr svg{ flex:none; width:112px; height:auto; }
.fx-quote-payment-copy{ min-width:0; color:#2e2e2e; font-size:.72rem; line-height:1.55; }
.fx-quote-payment-copy strong{ display:block; margin-bottom:3px; color:#4A0E0E; font-size:.78rem; }
.fx-quote-payment-copy a{ display:block; margin-top:5px; color:#2A3670; font-family:var(--fx-mono); font-size:.58rem; overflow-wrap:anywhere; }
.fx-quote-send-panel{ margin-top:16px; padding:18px; border:1px solid var(--line); border-radius:8px; background:#fff; }
.fx-quote-send-head{ margin-bottom:12px; }
.fx-quote-send-head h3{ margin:0; color:var(--ink); font-size:.9rem; }
.fx-quote-send-head p{ margin:4px 0 0; color:var(--muted); font-size:.74rem; }
.fx-quote-send-actions{ display:flex; flex-wrap:wrap; gap:8px; }
.fx-quote-send-actions .fx-quote-action-whatsapp{ background:#25D366; border-color:#25D366; color:#fff; }
.fx-quote-send-actions .fx-quote-action-whatsapp:hover:not(:disabled){ background:#128C7E; border-color:#128C7E; color:#fff; }
.fx-quote-send-actions .fx-quote-action-copy{ background:#0A192F; border-color:#0A192F; color:#fff; }
.fx-quote-send-actions .fx-quote-action-copy:hover:not(:disabled){ background:#142947; border-color:#142947; color:#fff; }
.fx-quote-send-actions .fx-quote-action-qr{ background:#4A0E0E; border-color:#4A0E0E; color:#fff; }
.fx-quote-send-actions .fx-quote-action-qr:hover:not(:disabled){ background:#320A0A; border-color:#320A0A; color:#fff; }
.fx-quote-send-actions .fx-quote-action-stk{ background:#1E6B3A; border-color:#1E6B3A; color:#fff; }
.fx-quote-send-actions .fx-quote-action-stk:hover:not(:disabled){ background:#18562F; border-color:#18562F; color:#fff; }
.fx-quote-send-link{ display:flex; align-items:center; gap:8px; margin-top:12px; }
.fx-quote-send-link .fx-input{ min-width:0; flex:1; font-family:var(--fx-mono); font-size:.68rem; }
.fx-quote-send-note{ margin:10px 0 0; color:var(--muted); font-size:.7rem; }
.fx-quote-verification{ display:flex; justify-content:space-between; align-items:flex-end; gap:20px; padding:14px clamp(20px,4vw,40px); border-top:1px dashed #4A0E0E; background:#fff; color:#8a7e6e; font-family:var(--fx-sans); font-size:.62rem; }
.fx-quote-barcode{ display:grid; gap:3px; justify-items:start; }
.fx-quote-barcode canvas{ display:block; width:auto; max-width:100%; height:40px; }
.fx-quote-barcode span{ color:#2e2e2e; font-family:var(--fx-mono); font-size:.58rem; letter-spacing:.08em; }
.fx-quote-timestamp{ text-align:right; white-space:nowrap; }
.fx-custom-quote-list{ display:grid; gap:12px; margin-bottom:14px; }
.fx-custom-quote-line{ padding:12px; border:1px solid var(--line); border-radius:6px; background:var(--white); }
.fx-custom-quote-line-head{ display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:8px; color:var(--muted); font-size:.7rem; font-weight:700; }
.fx-custom-quote-line-total{ color:var(--ink); font-family:var(--fx-mono); }

.fx-drawer{ position:fixed; inset:0; z-index:1000; display:flex; justify-content:flex-end; background:rgba(21,23,26,.45); animation:fxFade .2s ease; }
.fx-drawer-panel{ width:min(440px,100%); height:100%; display:flex; flex-direction:column; background:var(--white); box-shadow:-12px 0 32px rgba(21,23,26,.18); animation:fxDrawerIn .25s cubic-bezier(.22,.7,.3,1); }
@keyframes fxDrawerIn{ from{ transform:translateX(100%); } to{ transform:translateX(0); } }
.fx-drawer-head{ display:flex; justify-content:space-between; align-items:flex-start; gap:12px; padding:20px 22px 14px; border-bottom:1px solid var(--line); }
.fx-drawer-head h3{ font-size:.95rem; margin:0; display:flex; align-items:center; gap:8px; }
.fx-drawer-head p{ font-size:.75rem; color:var(--muted); margin-top:3px; }
.fx-drawer-body{ flex:1; min-height:0; overflow-y:auto; padding:18px 22px; display:grid; gap:14px; align-content:start; }
.fx-grid2{ display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.fx-grid3{ display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; }
.fx-drawer-foot{ display:flex; justify-content:flex-end; gap:8px; padding:14px 22px calc(14px + env(safe-area-inset-bottom)); border-top:1px solid var(--line); background:var(--bone); }

@media (max-width:880px){
  .fx-branches{ grid-template-columns:1fr; }
  .fx-branch + .fx-branch{ border-left:none; border-top:1px solid var(--line); }
  .fx-mast-right{ align-items:flex-start; }
  .fx-date-block, .fx-verify-block{ text-align:left; }
}
@media (max-width:640px){
  .fx-form-grid{ grid-template-columns:1fr; }
  .fx-grid2, .fx-grid3{ grid-template-columns:1fr; }
  .fx-quote-layout{ grid-template-columns:1fr; }
  .fx-quote-header{ align-items:flex-start; flex-direction:column; }
  .fx-quote-doc-ref{ text-align:left; }
  .fx-quote-info-grid{ grid-template-columns:1fr; gap:16px; }
  .fx-quote-verification{ align-items:flex-start; flex-direction:column; }
  .fx-quote-timestamp{ text-align:left; white-space:normal; }
  .fx-quote-payment-qr{ align-items:flex-start; flex-direction:column; }
  .fx-quote-send-actions{ display:grid; grid-template-columns:1fr; }
  .fx-quote-send-actions .fx-btn{ width:100%; }
  .fx-quote-send-link{ align-items:stretch; flex-direction:column; }
  .fx-quote-mode{ flex:1; }
  .fx-quote-mode button{ flex:1; }
  .fx-signatures{ grid-template-columns:1fr; gap:1.6rem; }
  .fx-stats{ grid-template-columns:1fr; }
  .fx-pick{ grid-template-columns:22px 1fr; gap:.75rem; }
  .fx-pick-amt{ grid-column:2; text-align:left; }
  .fx-drawer-foot{ flex-direction:column-reverse; }
  .fx-drawer-foot .fx-btn{ width:100%; }
}
@media print{
  @page{ size:A4 portrait; margin:12mm; }
  html, body{ margin:0 !important; padding:0 !important; background:#fff !important; }
  body.fx-printing-quotation *:not(.fx-print-ancestor):not(.fx-print-content){ display:none !important; }
  body.fx-printing-quotation .fx-print-ancestor:not(#fx-quotation-document){ display:contents !important; }
  body.fx-printing-quotation #fx-quotation-document{
    display:block !important; position:relative !important; width:100% !important; max-width:none !important;
    margin:0 !important; padding:0 !important; border:0 !important; border-radius:0 !important;
    box-shadow:none !important; overflow:visible !important;
  }
  body.fx-printing-quotation #fx-quotation-document *{
    print-color-adjust:exact !important; -webkit-print-color-adjust:exact !important;
  }
  .fx-quote-layout{ display:block; }
  .fx-quote-table-wrap{ overflow:visible; }
  .fx-quote-table thead{ display:table-header-group; }
  .fx-quote-table tr, .fx-quote-payment-qr, .fx-quote-verification{ break-inside:avoid; page-break-inside:avoid; }
}
`;

// ── Helpers ────────────────────────────────────────────────────────────────
const CURRENCIES = ['KES', 'USD'];
const sym = (c) => (c === 'USD' ? '$' : 'KES');
const fmt2 = (a, c) => `${sym(c)} ${Number(a || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmt0 = (a, c) => `${sym(c)} ${Math.round(Number(a || 0)).toLocaleString('en-US')}`;
const pad2 = (n) => String(n).padStart(2, '0');

const toDate = (v) => {
  if (!v) return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.slice(0, 10))) return new Date(`${v.slice(0, 10)}T00:00:00`);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dateKey = (value) => {
  const d = toDate(value);
  return d ? `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` : '';
};
const dateOffsetKey = (value, days) => {
  const d = toDate(value);
  if (!d) return '';
  d.setDate(d.getDate() + days);
  return dateKey(d);
};
const calculatedHeldDays = (record) => {
  return Math.max(1, getCareChargeSummary(record).daysInCare);
};
const resolvedStorageRate = (record) => {
  const charges = record?.charges || {};
  const rate = Number(charges.per_day ?? charges.daily_rate ?? charges.storage_rate ?? 2000);
  return Number.isFinite(rate) && rate >= 0 ? rate : 2000;
};
const shortDate = (v) => { const d = toDate(v); return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; };
const longDate = (v) => { const d = toDate(v); return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'; };
const firstText = (...values) => {
  const value = values.find((item) => (typeof item === 'string' || typeof item === 'number') && String(item).trim());
  return value == null ? '' : String(value).trim();
};

const sumBy = (rows, cur, get) => rows
  .filter((r) => (r.currency || 'KES') === cur)
  .reduce((s, r) => s + (parseFloat(get(r)) || 0), 0);
const isCareCharge = (charge) => [
  'daily storage', 'daily care', 'hourly storage', 'hourly care',
].includes(String(charge?.charge_type || '').trim().toLowerCase());
const paymentCurrency = (payment) => /m[\s-]?pesa|mobile[\s_-]?money/i.test(String(payment?.payment_method || ''))
  ? 'KES'
  : String(payment?.currency || 'KES').toUpperCase();
const sumPaymentsBy = (rows, cur) => rows
  .filter((payment) => paymentCurrency(payment) === cur)
  .reduce((total, payment) => total + (parseFloat(payment.amount) || 0), 0);
const isReceivedPayment = (payment) =>
  !['pending', 'failed', 'refunded'].includes(String(payment?.status || '').toLowerCase());

const pillClass = (m) => {
  const k = String(m || '').toLowerCase();
  if (k.includes('m-pesa') || k.includes('mpesa')) return 'fx-pill-mpesa';
  if (k.includes('cash')) return 'fx-pill-cash';
  if (k.includes('card')) return 'fx-pill-card';
  if (k.includes('insur')) return 'fx-pill-insurance';
  return 'fx-pill-bank';
};

// ── Charge catalogue ───────────────────────────────────────────────────────
// The care estimate is initialized automatically; all optional services remain
// opt-in through this catalogue.
const CHARGE_CATALOGUE = [
  { id: 'embalming', title: 'Embalming', desc: 'Preservation and preparation of the body', type: 'fixed', amount: 8000, charge_type: 'Embalming' },
  { id: 'storage', title: 'Daily Storage', desc: 'Cold-room storage, billed per day held', type: 'daily', amount: 2000, charge_type: 'Daily Storage' },
  { id: 'prep', title: 'Body Preparation & Dressing', desc: 'Washing, grooming and dressing for viewing', type: 'fixed', amount: 2500, charge_type: 'Body Preparation & Dressing' },
  { id: 'facility', title: 'Facility Fee', desc: 'Use of mortuary facilities and equipment', type: 'fixed', amount: 5000, charge_type: 'Facility Fee' },
  {
    id: 'reconstruction', title: 'Body Reconstruction', desc: 'Restoration after trauma / damage — pick a severity tier', type: 'tiered', charge_type: 'Body Reconstruction',
    tiers: [
      { id: 'minor', label: 'Minor', amount: 8000, note: 'Small abrasions, minimal shaping' },
      { id: 'moderate', label: 'Moderate', amount: 18000, note: 'Facial / limb repair, some suturing' },
      { id: 'severe', label: 'Severe', amount: 35000, note: 'Extensive trauma, major restoration' },
      { id: 'custom', label: 'Custom', amount: 0, note: 'Enter the quoted amount' },
    ]
  },
  { id: 'airlift', title: 'Hearse Transfer to JKIA', desc: 'Airlift transport from facility to Jomo Kenyatta Intl.', type: 'fixed', amount: 15000, charge_type: 'Hearse Transfer to JKIA' },
  { id: 'coffin_wrap', title: 'Coffin Wrapping & Packaging', desc: 'Protective wrapping and packaging for transit', type: 'fixed', amount: 15000, charge_type: 'Coffin Wrapping & Packaging' },
  { id: 'embalm_cert', title: 'Embalming Certificate', desc: 'Official certificate for travel / repatriation', type: 'fixed', amount: 10000, waivedBy: 'coffin_bundle', charge_type: 'Embalming Certificate' },
  { id: 'booking', title: 'Booking & Check-in', desc: 'Airline booking and cargo check-in coordination', type: 'fixed', amount: 10000, waivedBy: 'coffin_bundle', charge_type: 'Booking & Check-in' },
  { id: 'seal_cert', title: 'Seal Certificate', desc: 'Tamper-proof seal and certificate', type: 'fixed', amount: 5000, waivedBy: 'coffin_bundle', charge_type: 'Seal Certificate' },
  { id: 'custom', title: 'Custom Charge', desc: 'Any other charge — describe and enter the amount', type: 'custom', charge_type: 'Other' },
];

const tierAmount = (c, tierId, customAmt) => {
  const t = c.tiers?.find((x) => x.id === tierId);
  if (!t) return 0;
  return t.id === 'custom' ? (Number(customAmt) || 0) : t.amount;
};
const lineAmount = (c, daysHeld, tierId, reconCustom, customAmt) => {
  if (c.type === 'fixed') return c.amount;
  if (c.type === 'daily') return c.amount * Math.max(1, Number(daysHeld) || 1);
  if (c.type === 'tiered') return tierAmount(c, tierId, reconCustom);
  if (c.type === 'custom') return Number(customAmt) || 0;
  return 0;
};

// ── Statement details pane ────────────────────────────────────────────────
const StatementDetailsPane = ({ receipt, setField, mode = 'statement' }) => {
  const isQuotation = mode === 'quotation';
  const prefix = isQuotation ? 'q' : 'd';
  const documentLabel = isQuotation ? 'Quotation' : 'Statement';
  return (
  <div className="fx-card fx-no-print">
    <div className="fx-card-body">
      <div className="fx-card-head">
        <div>
          <h3 className="fx-card-title">{documentLabel} details</h3>
          <p className="fx-card-sub">These fields print on the quotation. Custom items and prices stay separate from the bill.</p>
        </div>
      </div>

      <div style={{ marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid var(--line)' }}>
        <div className="fx-sec-label" style={{ marginTop: 0 }}>{documentLabel}</div>
        <div className="fx-form-grid">
          <div className="fx-field"><label htmlFor={`${prefix}Currency`}>Currency</label>
            <select id={`${prefix}Currency`} className="fx-input" value={receipt.currency} onChange={(e) => setField('currency', e.target.value)}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="fx-field"><label htmlFor={`${prefix}Invoice`}>{isQuotation ? 'Quotation reference' : 'Invoice no.'}</label>
            <input id={`${prefix}Invoice`} className="fx-input" value={isQuotation ? receipt.quotationRef : receipt.invoice} onChange={(e) => setField(isQuotation ? 'quotationRef' : 'invoice', e.target.value)} />
          </div>
          <div className="fx-field"><label htmlFor={`${prefix}StmtDate`}>{isQuotation ? 'Quotation date' : 'Statement date'}</label>
            <input id={`${prefix}StmtDate`} className="fx-input" type="date" value={receipt.stmtDate} onChange={(e) => setField('stmtDate', e.target.value)} />
          </div>
          {isQuotation && (
            <div className="fx-field"><label htmlFor={`${prefix}ValidUntil`}>Valid until</label>
              <input id={`${prefix}ValidUntil`} className="fx-input" type="date" value={receipt.validUntil} onChange={(e) => setField('validUntil', e.target.value)} />
            </div>
          )}
          <div className="fx-field"><label htmlFor={`${prefix}ServiceDate`}>Service date</label>
            <input id={`${prefix}ServiceDate`} className="fx-input" type="date" value={receipt.serviceDate} onChange={(e) => setField('serviceDate', e.target.value)} />
          </div>
          <div className="fx-field fx-full"><label htmlFor={`${prefix}Adjust`}>Courtesy adjustment</label>
            <input id={`${prefix}Adjust`} className="fx-input" type="number" min="0" step="any" placeholder="0.00" value={receipt.adjust} onChange={(e) => setField('adjust', e.target.value)} />
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid var(--line)' }}>
        <div className="fx-sec-label" style={{ marginTop: 0 }}>Deceased</div>
        <div className="fx-form-grid">
          <div className="fx-field fx-full"><label htmlFor={`${prefix}Deceased`}>In loving memory of</label>
            <input id={`${prefix}Deceased`} className="fx-input" value={receipt.deceased} onChange={(e) => setField('deceased', e.target.value)} />
          </div>
          <div className="fx-field fx-full"><label htmlFor={`${prefix}Years`}>Years</label>
            <input id={`${prefix}Years`} className="fx-input" value={receipt.years} onChange={(e) => setField('years', e.target.value)} />
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid var(--line)' }}>
        <div className="fx-sec-label" style={{ marginTop: 0 }}>Signatories</div>
        <div className="fx-form-grid">
          <div className="fx-field"><label htmlFor={`${prefix}SigName`}>Signatory</label><input id={`${prefix}SigName`} className="fx-input" value={receipt.sigName} onChange={(e) => setField('sigName', e.target.value)} /></div>
          <div className="fx-field"><label htmlFor={`${prefix}SigTitle`}>Signatory title</label><input id={`${prefix}SigTitle`} className="fx-input" value={receipt.sigTitle} onChange={(e) => setField('sigTitle', e.target.value)} /></div>
          <div className="fx-field"><label htmlFor={`${prefix}RepName`}>Authorizing rep.</label><input id={`${prefix}RepName`} className="fx-input" value={receipt.repName} onChange={(e) => setField('repName', e.target.value)} /></div>
          <div className="fx-field"><label htmlFor={`${prefix}RepTitle`}>Rep. title</label><input id={`${prefix}RepTitle`} className="fx-input" value={receipt.repTitle} onChange={(e) => setField('repTitle', e.target.value)} /></div>
        </div>
      </div>

      <div>
        <div className="fx-sec-label" style={{ marginTop: 0 }}>Footer</div>
        <div className="fx-field"><label htmlFor={`${prefix}Quote`}>Footer quote</label>
          <input id={`${prefix}Quote`} className="fx-input" placeholder="e.g. Thank you for trusting us with your loved one." value={receipt.quote} onChange={(e) => setField('quote', e.target.value)} />
        </div>
      </div>
    </div>
  </div>
  );
};

const CustomQuoteItemsPane = ({ items, setItems, currency, onAdd, onRemove }) => {
  const updateItem = (id, field, value) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  return (
    <div className="fx-card fx-no-print">
      <div className="fx-card-body">
        <div className="fx-card-head">
          <div>
            <h3 className="fx-card-title">Custom quotation items</h3>
            <p className="fx-card-sub">These items affect this quotation only and do not change the bill.</p>
          </div>
          <button type="button" className="fx-btn fx-btn-ghost" onClick={onAdd}>
            <IcoPlus w={13} /> Add item
          </button>
        </div>

        <div className="fx-custom-quote-list">
          {items.map((item, index) => {
            const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
            return (
              <div className="fx-custom-quote-line" key={item.id}>
                <div className="fx-custom-quote-line-head">
                  <span>Item {pad2(index + 1)}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="fx-custom-quote-line-total">{fmt2(lineTotal, currency)}</span>
                    <button type="button" className="fx-icon-btn" title="Remove custom quotation item" aria-label={`Remove custom item ${index + 1}`} onClick={() => onRemove(item.id)}>
                      <IcoTrash w={14} />
                    </button>
                  </div>
                </div>
                <div className="fx-form-grid">
                  <div className="fx-field fx-full">
                    <label htmlFor={`customQuoteName-${item.id}`}>Service or item</label>
                    <input id={`customQuoteName-${item.id}`} className="fx-input" value={item.name} onChange={(event) => updateItem(item.id, 'name', event.target.value)} />
                  </div>
                  <div className="fx-field">
                    <label htmlFor={`customQuoteQty-${item.id}`}>Quantity</label>
                    <input id={`customQuoteQty-${item.id}`} className="fx-input" type="number" min="0" step="any" value={item.quantity} onChange={(event) => updateItem(item.id, 'quantity', event.target.value)} />
                  </div>
                  <div className="fx-field">
                    <label htmlFor={`customQuotePrice-${item.id}`}>Unit price</label>
                    <input id={`customQuotePrice-${item.id}`} className="fx-input" type="number" min="0" step="any" value={item.unitPrice} onChange={(event) => updateItem(item.id, 'unitPrice', event.target.value)} />
                  </div>
                  <div className="fx-field fx-full">
                    <label htmlFor={`customQuoteDesc-${item.id}`}>Details (optional)</label>
                    <input id={`customQuoteDesc-${item.id}`} className="fx-input" value={item.description} onChange={(event) => updateItem(item.id, 'description', event.target.value)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {items.length === 0 && <div className="fx-empty">Add an item to prepare this custom quotation.</div>}
      </div>
    </div>
  );
};

// ── Main component ─────────────────────────────────────────────────────────
const FinancialsTab = ({ charges: initialCharges, payments: initialPayments, deceasedId, deceased, nextOfKin, onDataChanged, branchSlug, refreshVersion = 0, billingLoaded = false }) => {
  const [payments, setPayments] = useState(initialPayments || []);
  const [chargeList, setChargeList] = useState(initialCharges || []);
  const [tab, setTab] = useState('charges');
  const [quotationMode, setQuotationMode] = useState('automatic');
  const [customQuoteLines, setCustomQuoteLines] = useState([]);
  const [customQuoteInitialized, setCustomQuoteInitialized] = useState(false);
  const [viewCur, setViewCur] = useState('KES');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showStkPush, setShowStkPush] = useState(false);
  const [showPaymentLinkModal, setShowPaymentLinkModal] = useState(false);
  const [paymentLink, setPaymentLink] = useState('');
  const [paymentLinkExpiresAt, setPaymentLinkExpiresAt] = useState('');
  const [paymentLinkLoading, setPaymentLinkLoading] = useState(false);
  const [paymentLinkError, setPaymentLinkError] = useState('');
  const [quotationGeneratedAt, setQuotationGeneratedAt] = useState(() => new Date());
  const [isRecording, setIsRecording] = useState(false);
  const [deletingChargeId, setDeletingChargeId] = useState(null);
  const [isSubmittingCharges, setIsSubmittingCharges] = useState(false);

  // ── Picker state ───────────────────────────────────────────────────────
  // The picker is a ONE-SHOT "add these" form. Nothing is ticked by default.
  // After a successful submit, the ticked rows are cleared and the catalogue
  // rows that were added are tracked in `addedIds` (so the user can still see
  // them greyed with an "Added" chip and cannot re-add them accidentally —
  // though they CAN use the Custom Charge row any number of times).
  const [selected, setSelected] = useState({});          // { [id]: true }
  const [addedIds, setAddedIds] = useState({});          // { [id]: true } — already on the bill
  const [daysHeld, setDaysHeld] = useState(() => calculatedHeldDays(deceased));
  const [tierChoice, setTierChoice] = useState('moderate');
  const [reconstructionCustom, setReconstructionCustom] = useState(0);
  const [customAmount, setCustomAmount] = useState(0);
  const [customDesc, setCustomDesc] = useState('');
  const [waiveBundle, setWaiveBundle] = useState(false);
  const autoCareChargeFor = useRef(null);

  const [paymentForm, setPaymentForm] = useState({
    date: todayKey(), currency: 'KES', payment_method: 'Cash',
    reference: '', amount: '', description: '', insurance_provider: '',
  });

  const { tenantData } = useTenantStore();
  const brand = useMemo(() => resolveTenantBranding(tenantData), [tenantData]);
  const brandEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brand.displayEmail || '') ? brand.displayEmail : '';
  const org = {
    name: brand.name || '',
    phone: brand.displayPhone || '',
    email: brandEmail,
    address: brand.displayAddress || brand.location || '',
    country: brand.country || '',
    branch: brand.displayBranch || '',
    logoUrl: brand.tenantLogoUrl || '',
  };

  const dName = deceased?.full_name || deceased?.name || deceased?.deceased_name || '';
  const dBirth = deceased?.date_of_birth || deceased?.dob || deceased?.birth_date || '';
  const dDeath = deceased?.date_of_death || deceased?.dod || deceased?.death_date || '';
  const dAdmNo = deceased?.admission_number || deceased?.admission_no || deceased?.admissionNumber || '';
  const careChargeSummary = useMemo(() => getCareChargeSummary(deceased), [deceased]);
  const storageRate = resolvedStorageRate(deceased);
  const chargeCatalogue = useMemo(() => CHARGE_CATALOGUE.map((charge) => (
    charge.id === 'storage' ? { ...charge, amount: storageRate } : charge
  )), [storageRate]);
  const holdingStart = deceased?.date_admitted || deceased?.received_on || deceased?.date_registered || deceased?.created_at;
  const holdingEnd = deceased?.dispatch_date || deceased?.release_date || deceased?.date_released;
  const holdingRateSource = deceased?.charges?.source === 'deceased_specific' || deceased?.charges?.is_default === false
    ? 'Deceased-specific rate' : 'Home default rate';
  const yearOf = (v) => { const d = toDate(v); return d ? String(d.getFullYear()) : ''; };
  const lifeYears = (yearOf(dBirth) && yearOf(dDeath)) ? `${yearOf(dBirth)} — ${yearOf(dDeath)}` : '';
  const quoteCaseRef = (dAdmNo || String(deceasedId || 'CASE').slice(-8)).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(-12) || 'CASE';

  const [receipt, setReceipt] = useState(() => ({
    currency: 'KES',
    invoice: dAdmNo || '',
    quotationRef: `QT-${quoteCaseRef}-${todayKey().replace(/-/g, '')}`,
    adjust: '',
    stmtDate: todayKey(),
    validUntil: dateOffsetKey(todayKey(), 14),
    serviceDate: (initialCharges || [])[0]?.service_date || todayKey(),
    deceased: dName,
    years: lifeYears,
    repName: '', repTitle: 'Authorizing Representative',
    sigName: '', sigTitle: '',
    quote: '',
  }));
  const setReceiptField = useCallback((k, v) => setReceipt((p) => ({ ...p, [k]: v })), []);
  const printQuotation = () => {
    setQuotationGeneratedAt(new Date());
    window.requestAnimationFrame(() => {
      const quotation = document.getElementById('fx-quotation-document');
      if (!quotation) {
        showToast.error('The quotation is not ready to print.');
        return;
      }

      const ancestors = [];
      for (let element = quotation; element && element !== document.body; element = element.parentElement) {
        element.classList.add('fx-print-ancestor');
        ancestors.push(element);
      }
      const content = Array.from(quotation.querySelectorAll('*'));
      content.forEach((element) => element.classList.add('fx-print-content'));
      document.body.classList.add('fx-printing-quotation');

      const cleanup = () => {
        document.body.classList.remove('fx-printing-quotation');
        ancestors.forEach((element) => element.classList.remove('fx-print-ancestor'));
        content.forEach((element) => element.classList.remove('fx-print-content'));
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      try {
        window.print();
      } catch (error) {
        cleanup();
        console.error('Could not print the quotation:', error);
        showToast.error('Could not open the print dialog.');
      }
    });
  };
  const customQuoteLineId = useRef(0);
  const makeCustomQuoteLine = useCallback((values = {}) => ({
    id: `custom-quote-${++customQuoteLineId.current}`,
    name: '',
    description: '',
    quantity: '1',
    unitPrice: '',
    ...values,
  }), []);

  useEffect(() => { setChargeList(initialCharges || []); }, [initialCharges]);
  useEffect(() => { setPayments(initialPayments || []); }, [initialPayments]);
  useEffect(() => { setDaysHeld(Math.max(1, careChargeSummary.daysInCare)); }, [careChargeSummary.daysInCare]);
  useEffect(() => {
    autoCareChargeFor.current = null;
    setAddedIds({});
    setSelected({});
  }, [deceasedId, branchSlug]);
  useEffect(() => {
    setReceipt((p) => ({ ...p, deceased: p.deceased || dName, years: p.years || lifeYears, invoice: p.invoice || dAdmNo }));
  }, [dName, lifeYears, dAdmNo]);

  const headers = useCallback(() => ({
    'x-tenant-slug': branchSlug || getTenantSlug(),
    ...(branchSlug ? { 'x-branch-slug': branchSlug, 'x-branch-db': branchSlug } : {}),
    'Authorization': `Bearer ${getAuthToken ? getAuthToken() : localStorage.getItem('token') || localStorage.getItem('authToken') || ''}`,
  }), [branchSlug]);

  useEffect(() => {
    if (!billingLoaded || !deceasedId || !deceased) return;
    const deceasedKey = `${branchSlug || ''}:${deceasedId}`;
    if (autoCareChargeFor.current === deceasedKey) return;

    if ((initialCharges || []).some(isCareCharge)) {
      autoCareChargeFor.current = deceasedKey;
      setAddedIds((current) => ({ ...current, storage: true }));
      return;
    }

    const amount = Number(careChargeSummary.total);
    if (!Number.isFinite(amount) || amount <= 0) return;

    autoCareChargeFor.current = deceasedKey;
    const chargeType = careChargeSummary.isHourly ? 'Hourly Storage' : 'Daily Storage';
    const unitLabel = careChargeSummary.isHourly ? 'hour' : 'day';
    const unitCount = careChargeSummary.isHourly
      ? careChargeSummary.billingUnits.toFixed(2)
      : String(careChargeSummary.billingUnits);
    const rate = Number(careChargeSummary.activeRate).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const description = `Care storage — ${unitCount} ${unitLabel}${careChargeSummary.billingUnits === 1 ? '' : 's'} @ ${careChargeSummary.currency} ${rate}/${unitLabel}`;
    setAddedIds((current) => ({ ...current, storage: true }));
    setSelected((current) => ({ ...current, storage: false }));
    setIsSubmittingCharges(true);
    axios.post(`${env.FULL_API_URL}/charges/initialize-care`, {
      deceased_id: deceasedId,
      charge_type: chargeType,
      amount,
      currency: careChargeSummary.currency,
      description,
      service_date: todayKey(),
    }, { headers: headers() }).then((response) => {
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Could not initialize the care charge');
      }
      const initializedCharge = response.data.data;
      if (initializedCharge) {
        setChargeList((current) => current.some((charge) => (
          String(charge.charge_id ?? charge.id) === String(initializedCharge.charge_id ?? initializedCharge.id)
        )) ? current : [initializedCharge, ...current]);
        setAddedIds((current) => ({ ...current, storage: true }));
      } else if (response.data?.skipped) {
        setAddedIds((current) => ({ ...current, storage: false }));
        showToast.error(response.data.message || 'The care charge was not added to the bill');
      }
      if (response.data?.created) {
        showToast.success(`${careChargeSummary.isHourly ? 'Hourly' : 'Daily'} care charge added to the bill`);
        onDataChanged?.();
      }
    }).catch((error) => {
      autoCareChargeFor.current = null;
      setAddedIds((current) => ({ ...current, storage: false }));
      console.error('Error initializing care charge:', error);
      showToast.error(error.response?.data?.message || error.message || 'Could not automatically add the care charge');
    }).finally(() => setIsSubmittingCharges(false));
  }, [billingLoaded, deceasedId, deceased, initialCharges, careChargeSummary, headers, onDataChanged, branchSlug]);

  const loadPayments = useCallback(async () => {
    if (!deceasedId) return;
    try {
      const res = await axios.get(`${env.FULL_API_URL}/payments/${deceasedId}`, { headers: headers() });
      if (res.data?.success) setPayments(res.data.data || []);
    } catch (error) { console.error('Error loading payments:', error); }
  }, [deceasedId, headers]);
  useEffect(() => { loadPayments(); }, [loadPayments, refreshVersion]);

  const paymentTenantSlug = String(branchSlug || getTenantSlug() || '').trim();
  const createPaymentLink = useCallback(async () => {
    if (!deceasedId) return '';
    setPaymentLinkLoading(true);
    setPaymentLinkError('');
    try {
      if (!paymentTenantSlug) throw new Error('Could not determine the tenant for this payment link.');
      const response = await axios.post(
        `${env.FULL_API_URL}/payments/${encodeURIComponent(deceasedId)}/payment-link`,
        {},
        { headers: headers() },
      );
      const result = response.data?.data;
      if (!response.data?.success || !result?.token) {
        throw new Error(response.data?.message || 'Could not create the payment link.');
      }
      setPaymentLink(result.token);
      setPaymentLinkExpiresAt(result.expiresAt || '');
      return `${window.location.origin}/${encodeURIComponent(paymentTenantSlug)}/pay/${result.token}`;
    } catch (error) {
      console.error('Error creating deceased payment link:', error);
      setPaymentLinkError(error.response?.data?.message || error.message || 'Could not create the payment link.');
      return '';
    } finally {
      setPaymentLinkLoading(false);
    }
  }, [deceasedId, headers, paymentTenantSlug]);

  const paymentLinkUrl = paymentLink && paymentTenantSlug
    ? `${window.location.origin}/${encodeURIComponent(paymentTenantSlug)}/pay/${paymentLink}`
    : '';
  const ensurePaymentLink = useCallback(async () => {
    if (paymentLinkUrl) return paymentLinkUrl;
    return createPaymentLink();
  }, [createPaymentLink, paymentLinkUrl]);
  const copyPaymentLink = async () => {
    if (!paymentLinkUrl) return;
    try {
      await navigator.clipboard.writeText(paymentLinkUrl);
      showToast.success('Payment link copied');
    } catch (error) {
      console.error('Could not copy payment link:', error);
      showToast.error('Could not access the clipboard. Select and copy the link instead.');
    }
  };
  const sharePaymentLink = async () => {
    if (!paymentLinkUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `M-Pesa payment for ${dName || 'funeral services'}`,
          text: `Use this secure link to pay the outstanding balance for ${dName || 'this account'}.`,
          url: paymentLinkUrl,
        });
      } catch (error) {
        if (error?.name !== 'AbortError') {
          console.error('Could not share payment link:', error);
          showToast.error('Could not share the payment link.');
        }
      }
      return;
    }
    await copyPaymentLink();
  };
  const copyQuotePaymentLink = async () => {
    const url = await ensurePaymentLink();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast.success('Payment link copied');
    } catch (error) {
      console.error('Could not copy payment link:', error);
      showToast.error('Could not access the clipboard. Select and copy the link below.');
    }
  };
  const shareQuoteViaWhatsApp = async () => {
    if (paymentLinkLoading) return;
    const whatsappWindow = window.open('about:blank', '_blank');
    if (whatsappWindow) whatsappWindow.opener = null;
    const url = await ensurePaymentLink();
    if (!url) {
      whatsappWindow?.close();
      return;
    }
    const phone = String(quotePhone || '').replace(/\D/g, '');
    const whatsappPhone = phone.startsWith('0') ? `254${phone.slice(1)}` : phone;
    const message = [
      `Hello${quoteRecipient ? ` ${quoteRecipient}` : ''},`,
      '',
      `Here is the quotation for ${quoteDeceasedName || 'the funeral service'}.`,
      `Quotation reference: ${receipt.quotationRef || '—'}`,
      `Quotation total: ${fmt2(total, rc)}`,
      `Current bill balance: ${fmt0(kesBalanceDue, 'KES')}`,
      `Secure M-Pesa payment link: ${url}`,
    ].join('\n');
    const recipient = whatsappPhone ? `/${whatsappPhone}` : '/';
    const whatsappUrl = `https://wa.me${recipient}?text=${encodeURIComponent(message)}`;
    if (!whatsappWindow) {
      showToast.error('Allow pop-ups to open WhatsApp, or copy the payment link below.');
      return;
    }
    whatsappWindow.location.href = whatsappUrl;
  };
  const openQuotePaymentQr = async () => {
    const url = await ensurePaymentLink();
    if (!url) return;
    window.requestAnimationFrame(() => {
      document.getElementById('fx-quote-payment-qr')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentForm.amount || !paymentForm.reference) { showToast.error('Please fill in all required fields'); return; }
    if (paymentForm.payment_method === 'Insurance' && !(paymentForm.insurance_provider || '').trim()) {
      showToast.error('Please enter the name of the insurance provider'); return;
    }
    setIsRecording(true);
    try {
      let userEmail = 'Unknown';
      try { const raw = localStorage.getItem('user'); if (raw) { const u = JSON.parse(raw); userEmail = u.email || u.username || 'Unknown'; } } catch (_) { }
      const res = await axios.post(`${env.FULL_API_URL}/payments`, {
        deceased_id: deceasedId,
        amount: parseFloat(paymentForm.amount),
        currency: paymentForm.currency || 'KES',
        payment_method: paymentForm.payment_method,
        insurance_provider: paymentForm.payment_method === 'Insurance' ? (paymentForm.insurance_provider || '').trim() || null : null,
        reference: paymentForm.reference,
        payment_date: paymentForm.date,
        description: paymentForm.description || null,
        recorded_by: userEmail,
      }, { headers: headers() });
      if (res.data?.success) {
        showToast.success('Payment recorded successfully');
        setShowPaymentModal(false);
        setPaymentForm((p) => ({ ...p, payment_method: 'Cash', reference: '', amount: '', description: '', insurance_provider: '' }));
        await loadPayments();
        if (onDataChanged) onDataChanged();
      }
    } catch (error) { console.error('Error recording payment:', error); showToast.error('Failed to record payment'); }
    finally { setIsRecording(false); }
  };

  // ── Submit ONLY the ticked, not-yet-added rows ─────────────────────────
  const handleSubmitCharges = async (e) => {
    e.preventDefault();
    if (!deceasedId) { showToast.error('Deceased ID missing'); return; }

    // Build the lines from the ticked catalogue rows only.
    // Skip rows already on the bill (addedIds) so re-submits never duplicate.
    // The "custom" row is the ONE exception — it can be added any number of
    // times because each occurrence is a distinct custom charge.
    const lines = chargeCatalogue
      .filter((c) => {
        if (!selected[c.id]) return false;
        if (c.type === 'custom') return true;        // allow repeats
        return !addedIds[c.id];                      // skip already-added
      })
      .map((c) => {
        const waived = !!(c.waivedBy && waiveBundle);
        if (waived) return null;
        const amount = lineAmount(c, daysHeld, tierChoice, reconstructionCustom, customAmount);
        if (!amount || amount <= 0) return null;
        let description = c.desc;
        if (c.id === 'storage') description = `Cold-room storage — ${daysHeld} day${daysHeld > 1 ? 's' : ''} @ ${fmt0(storageRate, 'KES')}/day`;
        if (c.id === 'reconstruction') {
          const t = c.tiers.find((x) => x.id === tierChoice);
          description = `Body reconstruction — ${t?.label || 'Custom'}${tierChoice === 'custom' ? '' : ' severity'}`;
        }
        if (c.id === 'custom') description = customDesc || 'Custom charge';
        return {
          _catalogueId: c.id,
          charge_type: c.charge_type || c.title,
          amount,
          currency: viewCur,
          description,
          service_date: receipt.serviceDate || todayKey(),
        };
      })
      .filter(Boolean);

    if (lines.length === 0) {
      showToast.error('Tick at least one charge with a non-zero amount');
      return;
    }

    setIsSubmittingCharges(true);
    try {
      const created = [];
      const succeededIds = [];
      for (const line of lines) {
        const { _catalogueId, ...payload } = line;
        const res = await axios.post(
          `${env.FULL_API_URL}/charges`,
          { deceased_id: deceasedId, ...payload },
          { headers: headers() },
        );
        if (res.data?.success && res.data.data) {
          created.push(res.data.data);
          if (_catalogueId !== 'custom') succeededIds.push(_catalogueId);
        }
      }
      if (created.length) {
        setChargeList((prev) => [...created, ...prev]);
        // Mark succeeded IDs as "already on the bill" and clear their tick.
        setAddedIds((prev) => {
          const next = { ...prev };
          succeededIds.forEach((id) => { next[id] = true; });
          return next;
        });
        setSelected((prev) => {
          const next = { ...prev };
          succeededIds.forEach((id) => { delete next[id]; });
          delete next.custom;   // reset custom row so it's ready for the next one
          return next;
        });
        // Reset custom-charge inputs so the next custom can be typed fresh
        setCustomAmount(0);
        setCustomDesc('');
        showToast.success(`${created.length} charge${created.length === 1 ? '' : 's'} added to bill`);
        if (onDataChanged) onDataChanged();
      }
    } catch (error) {
      console.error('Error adding charges:', error);
      showToast.error(error.response?.data?.message || error.message || 'Failed to add charges');
    } finally {
      setIsSubmittingCharges(false);
    }
  };

  const handleDeleteCharge = async (chargeId) => {
    if (!window.confirm('Remove this charge from the bill?')) return;
    setDeletingChargeId(chargeId);
    try {
      await axios.delete(`${env.FULL_API_URL}/charges/${chargeId}`, { headers: headers() });
      setChargeList((prev) => prev.filter((c) => (c.charge_id ?? c.id) !== chargeId));
      showToast.success('Charge removed');
      if (onDataChanged) onDataChanged();
    } catch (error) {
      console.error('Error deleting charge:', error);
      showToast.error(error.response?.data?.message || 'Failed to remove charge');
    } finally { setDeletingChargeId(null); }
  };

  // Derived
  const chargeAmount = (c) => c.amount ?? c.charge_amount;
  const receivedPayments = useMemo(() => payments.filter(isReceivedPayment), [payments]);
  const shownPayments = useMemo(() => payments.filter((p) => paymentCurrency(p) === viewCur), [payments, viewCur]);
  const shownCharges = useMemo(() => chargeList.filter((c) => (c.currency || 'KES') === viewCur), [chargeList, viewCur]);
  const billed = sumBy(chargeList, viewCur, chargeAmount);
  const paidForCurrency = sumPaymentsBy(receivedPayments, viewCur);
  const balanceDueForCurrency = Math.max(0, billed - paidForCurrency);
  const settlementStatus = billed <= 0 ? 'No bill' : balanceDueForCurrency <= 0.004
    ? 'Paid' : paidForCurrency > 0.004 ? 'Partially paid' : 'Unpaid';
  const kesBalanceDue = Math.max(0, sumBy(chargeList, 'KES', chargeAmount) - sumPaymentsBy(receivedPayments, 'KES'));
  const mpesaBalanceDue = Math.floor(kesBalanceDue);
  const largest = shownCharges.reduce((m, c) => Math.max(m, Number(chargeAmount(c)) || 0), 0);
  const biggestRow = shownCharges.find((c) => Number(chargeAmount(c)) === largest);
  const careCurrency = careChargeSummary.currency;
  const estimatedCareTotal = careChargeSummary.total;

  const dues = CURRENCIES
    .map((c) => ({ c, b: sumBy(chargeList, c, chargeAmount) - sumPaymentsBy(receivedPayments, c) }))
    .filter((r) => r.b > 0.004);

  const rc = quotationMode === 'automatic' ? viewCur : receipt.currency;
  const rcItems = chargeList.filter((c) => (c.currency || 'KES') === rc);
  const rcPays = receivedPayments.filter((p) => paymentCurrency(p) === rc);
  const automaticQuoteLines = rcItems.map((charge, index) => ({
    id: charge.charge_id ?? charge.id ?? `charge-${index}`,
    name: charge.charge_type || 'Charge',
    description: charge.description || '',
    quantity: 1,
    unitPrice: Number(chargeAmount(charge)) || 0,
  }));
  const quotationLines = quotationMode === 'custom' ? customQuoteLines : automaticQuoteLines;
  const subtotal = quotationLines.reduce(
    (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0),
    0,
  );
  const paid = sumPaymentsBy(rcPays, rc);
  const adjust = Math.max(0, parseFloat(receipt.adjust) || 0);
  const total = Math.max(0, subtotal - adjust);
  const balance = total - paid;
  const depositApplied = Math.min(Math.max(0, paid), total);
  const monogram = (org.name || 'O').trim().charAt(0).toUpperCase();
  const quoteRecipient = firstText(nextOfKin?.full_name, nextOfKin?.name, nextOfKin?.contact_name, deceased?.next_of_kin_name, deceased?.contact_person);
  const quoteRelationship = firstText(nextOfKin?.relationship, nextOfKin?.relation, deceased?.next_of_kin_relationship);
  const quotePhone = firstText(nextOfKin?.phone_number, nextOfKin?.phone, nextOfKin?.contact_number, nextOfKin?.telephone, nextOfKin?.mobile, nextOfKin?.contact, deceased?.next_of_kin_phone, deceased?.contact_phone, deceased?.phone_number);
  const quoteEmail = firstText(nextOfKin?.email, nextOfKin?.email_address, deceased?.contact_email);
  const quoteAddress = firstText(nextOfKin?.address, nextOfKin?.postal_address, nextOfKin?.location, deceased?.contact_address);
  const quoteDeceasedName = quotationMode === 'automatic' ? firstText(dName, receipt.deceased) : receipt.deceased;
  const quoteLifeYears = quotationMode === 'automatic' ? firstText(lifeYears, receipt.years) : receipt.years;
  const quoteServiceDate = quotationMode === 'automatic'
    ? firstText(deceased?.service_date, deceased?.burial_date, deceased?.funeral_date, rcItems[0]?.service_date, receipt.serviceDate)
    : receipt.serviceDate;
  const quoteStatus = total > 0.004 && balance <= 0.004
    ? 'Paid'
    : paid > 0.004 && total > 0.004
      ? 'Partially paid'
      : 'Unpaid';

  const selectQuotationMode = (mode) => {
    if (mode === 'custom' && !customQuoteInitialized) {
      const initialLines = automaticQuoteLines.map((line) => makeCustomQuoteLine({
        name: line.name,
        description: line.description,
        quantity: String(line.quantity),
        unitPrice: String(line.unitPrice),
      }));
      setCustomQuoteLines(initialLines.length ? initialLines : [makeCustomQuoteLine()]);
      setCustomQuoteInitialized(true);
      setReceipt((current) => ({ ...current, currency: viewCur }));
    }
    setQuotationMode(mode);
  };
  const addCustomQuoteLine = () => setCustomQuoteLines((current) => [...current, makeCustomQuoteLine()]);
  const removeCustomQuoteLine = (id) => setCustomQuoteLines((current) => current.filter((line) => line.id !== id));

  // Picker subtotal counts ONLY ticked, not-yet-added rows (with custom
  // exceptions allowed since custom may repeat).
  const pickerLines = chargeCatalogue.filter((c) => {
    if (!selected[c.id]) return false;
    if (c.type === 'custom') return true;
    return !addedIds[c.id];
  });
  const pickerCount = pickerLines.length;

  const payPanelRef = useRef(null);
  useEffect(() => {
    if (!showPaymentModal) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setShowPaymentModal(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => { const first = payPanelRef.current?.querySelector('input, select, button'); if (first) first.focus(); }, 320);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; clearTimeout(t); };
  }, [showPaymentModal]);

  const TABS = [
    { key: 'charges', label: 'Itemized Charges', Icon: IcoReceipt },
    { key: 'quotation', label: 'Generate Quotation', Icon: IcoReceipt },
    { key: 'payments', label: 'Payments', Icon: IcoCard },
  ];

  return (
    <div className="fx-root">
      <style>{FX_CSS}</style>

      {/* Top nav */}
      <div className="fx-topbar fx-no-print">
        <nav className="fx-tabs" role="tablist">
          {TABS.map((t) => {
            const TabIcon = t.Icon;
            return (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
                className={'fx-tab' + (tab === t.key ? ' active' : '')} onClick={() => setTab(t.key)}>
                <TabIcon w={13} />{t.label}
              </button>
            );
          })}
        </nav>
        <div className="fx-topbar-side">
          <div className="fx-seg">
            {CURRENCIES.map((c) => (
              <button key={c} type="button" className={viewCur === c ? 'on' : ''} onClick={() => setViewCur(c)}>{c}</button>
            ))}
          </div>
          <span className={'fx-chip ' + (dues.length ? 'due' : 'ok')}>
            {dues.length ? dues.map((r) => `${fmt0(r.b, r.c)} due`).join(' · ') : 'Settled'}
          </span>
        </div>
      </div>

      {/* ═══ TAB 1 · ITEMIZED CHARGES ═══ */}
      <section className={'fx-panel' + (tab === 'charges' ? ' active' : '')} role="tabpanel">
        <div className="fx-stats fx-no-print">
          <div className="fx-stat fx-stat-total">
            <div className="fx-stat-label">Total billed</div>
            <div className="fx-stat-val">{fmt0(billed, viewCur)}</div>
            <div className="fx-stat-sub">{shownCharges.length} item{shownCharges.length === 1 ? '' : 's'} on the bill</div>
          </div>
          <div className="fx-stat fx-stat-count">
            <div className="fx-stat-label">Items on bill</div>
            <div className="fx-stat-val">{shownCharges.length}</div>
            <div className="fx-stat-sub">line items numbered like the statement</div>
          </div>
          <div className="fx-stat fx-stat-largest">
            <div className="fx-stat-label">Largest item</div>
            <div className="fx-stat-val">{shownCharges.length ? fmt0(largest, viewCur) : '—'}</div>
            <div className="fx-stat-sub">{biggestRow ? (biggestRow.charge_type || 'Charge') : 'no items yet'}</div>
          </div>
          <div className={'fx-stat fx-stat-paid' + (settlementStatus === 'Paid' ? ' settled' : '')}>
            <div className="fx-stat-label">Paid</div>
            <div className="fx-stat-val">{fmt0(paidForCurrency, viewCur)}</div>
            <div className="fx-stat-sub">{settlementStatus === 'Paid' ? 'Fully paid · confirmed payments' : 'confirmed payments received'}</div>
          </div>
          <div className={'fx-stat fx-stat-balance' + (settlementStatus === 'Paid' ? ' settled' : balanceDueForCurrency > 0.004 ? ' due' : '')}>
            <div className="fx-stat-label">Balance due</div>
            <div className="fx-stat-val">{fmt0(balanceDueForCurrency, viewCur)}</div>
            <div className="fx-stat-sub">{settlementStatus}</div>
          </div>
        </div>

        {/* Existing charges list */}
        <div className="fx-card">
          <div className="fx-card-body">
            <div className="fx-section-head">
              <span className="fx-section-num">01</span>
              <h2 className="fx-section-title">Itemized Charges</h2>
            </div>

            <table className="fx-table">
              <thead>
                <tr><th className="num">#</th><th>Item</th><th>Date</th><th className="amt">Amount</th><th style={{ width: 40 }}></th></tr>
              </thead>
              <tbody>
                {shownCharges.length === 0 && (
                  <tr><td colSpan={5}><div className="fx-empty">No charges billed in {viewCur} yet.</div></td></tr>
                )}
                {shownCharges.map((c, i) => {
                  const cid = c.charge_id ?? c.id;
                  return (
                    <tr key={cid ?? i}>
                      <td className="num">{pad2(i + 1)}</td>
                      <td>
                        <span className="item-main">{c.charge_type || 'Charge'}</span>
                        {c.description && <span className="item-sub">{c.description}</span>}
                      </td>
                      <td>{shortDate(c.service_date)}</td>
                      <td className="amt">{fmt2(chargeAmount(c), c.currency)}</td>
                      <td>
                        <button type="button" className="fx-icon-btn" title="Remove charge" disabled={deletingChargeId === cid} onClick={() => handleDeleteCharge(cid)}>
                          <IcoTrash w={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <form className="fx-card" onSubmit={handleSubmitCharges} noValidate>
          <div className="fx-card-body">
            <div className="fx-section-head">
              <span className="fx-section-num">02</span>
              <h2 className="fx-section-title">Select the Charges to Apply</h2>
            </div>

            <div className="fx-form-grid" style={{ marginBottom: 16, maxWidth: 420 }}>
              <div className="fx-field">
                <label htmlFor="daysHeld">Days held</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input id="daysHeld" className="fx-days-input" type="number" min="1" value={daysHeld}
                    onChange={(e) => setDaysHeld(Math.max(1, Number(e.target.value) || 1))} />
                  <span style={{ color: 'var(--muted)', fontSize: '.78rem' }}>days</span>
                </div>
                <div style={{ color: 'var(--muted)', fontSize: '.7rem', marginTop: 7, lineHeight: 1.45 }}>
                  Calculated from {dateKey(holdingStart) || 'admission date'}{holdingEnd ? ` to ${dateKey(holdingEnd)}` : ' to today'} · {holdingRateSource} · {fmt0(storageRate, careCurrency)}/day
                  <br />Estimated care total: {fmt0(estimatedCareTotal, careCurrency)}
                </div>
              </div>
            </div>

            <label className="fx-waiver-banner">
              <input type="checkbox" checked={waiveBundle} onChange={(e) => setWaiveBundle(e.target.checked)} />
              <div style={{ flex: 1 }}>
                <div className="fx-waiver-title">Coffin was purchased from our funeral home</div>
                <div className="fx-waiver-desc">
                  Tick to waive the <strong>Embalming Certificate</strong>, <strong>Booking &amp; Check-in</strong> and <strong>Seal Certificate</strong> charges.
                  Optional — leave unticked if the coffin came from elsewhere.
                </div>
              </div>
            </label>

            <div className="fx-picker">
              {chargeCatalogue.map((c) => {
                const isAdded = !!addedIds[c.id] && c.type !== 'custom';
                const on = !!selected[c.id];
                const waived = !!(c.waivedBy && waiveBundle);
                const amount = lineAmount(c, daysHeld, tierChoice, reconstructionCustom, customAmount);
                return (
                  <div key={c.id} className={'fx-pick' + (on ? ' on' : ' off') + (waived ? ' waived' : '') + (isAdded ? ' added' : '')}>
                    <input
                      type="checkbox"
                      className="fx-pick-check"
                      checked={on}
                      disabled={isAdded}
                      onChange={() => {
                        if (isAdded) return;
                        setSelected((p) => ({ ...p, [c.id]: !p[c.id] }));
                      }}
                      aria-label={`Toggle ${c.title}`}
                    />
                    <div className="fx-pick-body">
                      <div className="fx-pick-title">
                        {c.title}
                        {c.type === 'daily' && on && !isAdded && <span className="fx-qty-chip">× {daysHeld} day{daysHeld > 1 ? 's' : ''}</span>}
                        {waived && !isAdded && <span className="fx-waived-chip">— waived</span>}
                        {isAdded && <span className="fx-added-chip">added</span>}
                      </div>
                      <div className="fx-pick-desc">{c.desc}</div>

                      {c.type === 'tiered' && on && !isAdded && (
                        <div className="fx-tier-block">
                          <div className="fx-tier-label">Severity</div>
                          <div className="fx-tier-row">
                            {c.tiers.map((t) => (
                              <label key={t.id} className={'fx-tier-opt' + (tierChoice === t.id ? ' active' : '')}>
                                <input type="radio" name={`tier-${c.id}`} value={t.id} checked={tierChoice === t.id}
                                  onChange={() => setTierChoice(t.id)} style={{ display: 'none' }} />
                                <div className="fx-tier-name">{t.label}</div>
                                <div className="fx-tier-amount">{t.id === 'custom' ? 'Enter amount' : fmt0(t.amount, viewCur)}</div>
                              </label>
                            ))}
                          </div>
                          {tierChoice === 'custom' && (
                            <div className="fx-custom-inline">
                              <label className="fx-custom-label">Quoted amount</label>
                              <input type="number" min="0" step="100" value={reconstructionCustom || ''}
                                onChange={(e) => setReconstructionCustom(Number(e.target.value) || 0)}
                                className="fx-custom-input" placeholder="0" />
                            </div>
                          )}
                          <div className="fx-tier-note">{c.tiers.find((t) => t.id === tierChoice)?.note}</div>
                        </div>
                      )}

                      {c.type === 'custom' && on && (
                        <div style={{ marginTop: 10 }}>
                          <div className="fx-custom-inline">
                            <label className="fx-custom-label">Description</label>
                            <input type="text" value={customDesc} onChange={(e) => setCustomDesc(e.target.value)}
                              className="fx-custom-input" style={{ flex: '1 1 220px' }} placeholder="e.g. Repairs after damage" />
                          </div>
                          <div className="fx-custom-inline">
                            <label className="fx-custom-label">Amount</label>
                            <input type="number" min="0" step="50" value={customAmount || ''}
                              onChange={(e) => setCustomAmount(Number(e.target.value) || 0)}
                              className="fx-custom-input" placeholder="0" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="fx-pick-amt">
                      {isAdded
                        ? 'On bill'
                        : !on
                          ? '—'
                          : waived
                            ? <><s>{fmt0(amount, viewCur)}</s><span className="fx-free">FREE</span></>
                            : (c.type === 'custom' || (c.type === 'tiered' && tierChoice === 'custom'))
                              ? (amount > 0 ? fmt0(amount, viewCur) : 'Enter amount')
                              : fmt0(amount, viewCur)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="submit" className="fx-btn fx-btn-primary" disabled={isSubmittingCharges || pickerCount === 0}>
                <IcoPlus w={13} /> {isSubmittingCharges ? 'Adding…' : `Add ${pickerCount} charge${pickerCount === 1 ? '' : 's'} to bill`}
              </button>
            </div>
          </div>
        </form>

      </section>

      {/* ═══ TAB · GENERATE QUOTATION ═══ */}
      <section className={'fx-panel fx-print-target' + (tab === 'quotation' ? ' active' : '')} role="tabpanel">
        <div className="fx-card fx-no-print" style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="fx-card-title"><IcoReceipt w={15} /> Quotation</h2>
            <p className="fx-card-sub" style={{ margin: 0 }}>Generated from the current bill. Use a custom quotation to edit items without changing the bill.</p>
          </div>
          <div className="fx-quote-toolbar-side">
            <div className="fx-quote-mode" role="group" aria-label="Quotation mode">
              <button type="button" className={quotationMode === 'automatic' ? 'active' : ''} aria-pressed={quotationMode === 'automatic'} onClick={() => selectQuotationMode('automatic')}>
                Auto from bill
              </button>
              <button type="button" className={quotationMode === 'custom' ? 'active' : ''} aria-pressed={quotationMode === 'custom'} onClick={() => selectQuotationMode('custom')}>
                Custom quotation
              </button>
            </div>
            <button type="button" className="fx-btn fx-btn-ink" onClick={printQuotation}>
              <IcoPrinter w={14} /> Print / Save PDF
            </button>
          </div>
        </div>

        <div className="fx-quote-layout">
          <article className="fx-quotation" id="fx-quotation-document">
            <header className="fx-quote-header">
              <div className="fx-quote-brand">
                <div className="fx-quote-mark">
                  {monogram}
                  {org.logoUrl && <img src={org.logoUrl} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
                </div>
                <div>
                  <h1 className="fx-quote-brand-name">{org.name || 'Funeral Services'}</h1>
                  <div className="fx-quote-brand-meta">Funeral Home &amp; Crematorium</div>
                </div>
              </div>
              <div className="fx-quote-doc-ref">Ref: {receipt.quotationRef || '—'}</div>
            </header>

            <div className="fx-quote-content">
              <div className="fx-quote-info-grid">
                <div className="fx-quote-info-block">
                  <h3>Prepared For</h3>
                  <strong>{quoteRecipient || '—'}</strong>
                  {quoteAddress && <div>{quoteAddress}</div>}
                  {quotePhone && <div>{quotePhone}</div>}
                  {quoteEmail && <div>{quoteEmail}</div>}
                  {quoteRelationship && <span className="fx-quote-badge">{quoteRelationship}</span>}
                </div>
                <div className="fx-quote-info-block">
                  <h3>Deceased</h3>
                  <strong>{quoteDeceasedName || '—'}</strong>
                  {dDeath && <div>Date of passing: {longDate(dDeath)}</div>}
                  {quoteLifeYears && <div>{quoteLifeYears}</div>}
                  <div>Service date: {longDate(quoteServiceDate)}</div>
                  {dAdmNo && <div>Admission no: {dAdmNo}</div>}
                </div>
                <div className="fx-quote-info-block">
                  <h3>Quotation Details</h3>
                  <div><strong>Date:</strong> {longDate(receipt.stmtDate)}</div>
                  <div><strong>Valid until:</strong> {longDate(receipt.validUntil)}</div>
                  <div><strong>Branch:</strong> {org.branch || branchSlug || '—'}</div>
                  <div><strong>Currency:</strong> {rc}</div>
                </div>
              </div>

              <h2 className="fx-quote-service-title">Funeral Services &amp; Merchandise</h2>
              <div className="fx-quote-table-wrap">
                <table className="fx-quote-table">
                  <thead>
                    <tr><th>Description</th><th>Qty</th><th>Unit Price ({rc})</th><th>Total ({rc})</th></tr>
                  </thead>
                  <tbody>
                    {quotationLines.length === 0 && <tr><td colSpan={4}>No services or charges are currently listed.</td></tr>}
                    {quotationLines.map((line, index) => {
                      const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                      return (
                        <tr key={line.id ?? index}>
                          <td>
                            <span className="fx-quote-item-name">{line.name || 'Custom item'}</span>
                            {line.description && <span className="fx-quote-item-description">{line.description}</span>}
                          </td>
                          <td>{line.quantity || '—'}</td>
                          <td>{fmt2(line.unitPrice, rc)}</td>
                          <td>{fmt2(lineTotal, rc)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="fx-quote-summary-wrap">
                <div className="fx-quote-summary">
                  <div className="fx-quote-summary-row"><span>Subtotal</span><strong>{fmt2(subtotal, rc)}</strong></div>
                  {adjust > 0 && <div className="fx-quote-summary-row"><span>Courtesy adjustment</span><strong>− {fmt2(adjust, rc)}</strong></div>}
                  {depositApplied > 0 && <div className="fx-quote-summary-row paid"><span>Less: Deposit paid</span><strong>− {fmt2(depositApplied, rc)}</strong></div>}
                  <div className="fx-quote-summary-row grand"><span>Total Due</span><strong>{fmt2(Math.max(0, balance), rc)}</strong></div>
                </div>
                <div style={{ display: 'grid', alignContent: 'center', gap: 8 }}>
                  <span className={'fx-quote-status' + (quoteStatus === 'Paid' ? ' paid' : quoteStatus === 'Partially paid' ? ' partial' : '')}>{quoteStatus}</span>
                  <span className="fx-quote-status-note">{balance > 0.004 ? 'Balance due before service' : 'No balance due'}</span>
                </div>
              </div>
              {paymentLinkUrl && mpesaBalanceDue >= 1 && (
                <div className="fx-quote-payment-qr" id="fx-quote-payment-qr">
                  <QRCodeSVG value={paymentLinkUrl} size={112} level="M" aria-label="QR code for this deceased's M-Pesa payment page" />
                  <div className="fx-quote-payment-copy">
                    <strong>Scan to pay this account by M-Pesa</strong>
                    <span>Current outstanding bill balance: {fmt0(kesBalanceDue, 'KES')}. The secure page verifies the live balance before payment.{paymentLinkExpiresAt ? ` Link expires ${shortDate(paymentLinkExpiresAt)}.` : ''}</span>
                    <a href={paymentLinkUrl}>{paymentLinkUrl}</a>
                  </div>
                </div>
              )}
            </div>

            <div className="fx-quote-verification">
              <div className="fx-quote-barcode">
                <QuotationBarcode value={receipt.quotationRef || dAdmNo || 'QUOTATION'} />
                <span>{receipt.quotationRef || dAdmNo || 'QUOTATION'}</span>
              </div>
              <div className="fx-quote-timestamp">
                Generated {quotationGeneratedAt.toLocaleString('en-KE', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Africa/Nairobi',
                })} EAT
              </div>
            </div>
          </article>

          {quotationMode === 'custom' && (
            <div>
              <CustomQuoteItemsPane
                items={customQuoteLines}
                setItems={setCustomQuoteLines}
                currency={rc}
                onAdd={addCustomQuoteLine}
                onRemove={removeCustomQuoteLine}
              />
              <StatementDetailsPane receipt={receipt} setField={setReceiptField} mode="quotation" />
            </div>
          )}
        </div>
        <div className="fx-quote-send-panel fx-no-print">
          <div className="fx-quote-send-head">
            <h3>Send quotation &amp; collect payment</h3>
            <p>Share the quotation summary and a secure payment link for {quoteDeceasedName || dName || 'this deceased'}.</p>
          </div>
          <div className="fx-quote-send-actions">
            <button type="button" className="fx-btn fx-quote-action-whatsapp" disabled={paymentLinkLoading || mpesaBalanceDue < 1} onClick={shareQuoteViaWhatsApp}>
              {paymentLinkLoading ? 'Preparing link…' : 'Send via WhatsApp'}
            </button>
            <button type="button" className="fx-btn fx-quote-action-copy" disabled={paymentLinkLoading || mpesaBalanceDue < 1} onClick={copyQuotePaymentLink}>
              Copy payment link
            </button>
            <button type="button" className="fx-btn fx-quote-action-qr" disabled={paymentLinkLoading || mpesaBalanceDue < 1} onClick={openQuotePaymentQr}>
              {paymentLinkUrl ? 'View payment QR' : 'Generate payment QR'}
            </button>
            <button type="button" className="fx-btn fx-quote-action-stk" disabled={mpesaBalanceDue < 1} onClick={() => setShowStkPush(true)}>
              Send M-Pesa STK · {fmt0(mpesaBalanceDue, 'KES')}
            </button>
          </div>
          {paymentLinkLoading && <p className="fx-quote-send-note" role="status">Creating a secure deceased-specific payment link…</p>}
          {paymentLinkError && <p className="fx-quote-send-note" role="alert" style={{ color: 'var(--red)' }}>{paymentLinkError}</p>}
          {quotationMode === 'custom' && (
            <p className="fx-quote-send-note">The payment link and QR collect the current bill balance; custom quotation edits do not change the bill.</p>
          )}
          {paymentLinkUrl && (
            <div className="fx-quote-send-link">
              <input className="fx-input" aria-label="Deceased-specific payment link" value={paymentLinkUrl} readOnly onFocus={(event) => event.target.select()} />
              <button type="button" className="fx-btn fx-btn-ghost" onClick={copyPaymentLink}>Copy link</button>
            </div>
          )}
        </div>
      </section>

      {/* ═══ TAB 3 · PAYMENTS ═══ */}
      <section className={'fx-panel' + (tab === 'payments' ? ' active' : '')} role="tabpanel">
        <div className="fx-card">
          <div className="fx-card-body">
            <div className="fx-card-head">
              <div>
                <h2 className="fx-card-title"><IcoCard w={15} sw={2} /> Payment History</h2>
                <p className="fx-card-sub">Every payment received, with method and reference.</p>
              </div>
              <div className="fx-payment-actions">
                {mpesaBalanceDue >= 1 && (
                  <>
                    <button type="button" className="fx-btn fx-btn-primary" onClick={() => setShowStkPush(true)}>
                      Request M-Pesa · {fmt0(mpesaBalanceDue, 'KES')}
                    </button>
                    <button type="button" className="fx-btn fx-btn-ghost" onClick={() => {
                      setPaymentLinkError('');
                      setShowPaymentLinkModal(true);
                      if (!paymentLinkUrl) createPaymentLink();
                    }}>
                      Share payment QR
                    </button>
                  </>
                )}
                <button type="button" className="fx-btn fx-btn-ink" onClick={() => setShowPaymentModal(true)}>
                  <IcoPlus w={13} /> Record payment
                </button>
              </div>
            </div>

            <table className="fx-table">
              <thead>
                <tr><th>Date</th><th>Method</th><th>Insurance</th><th>Reference</th><th>Description</th><th className="amt">Amount</th><th>Recorded by</th></tr>
              </thead>
              <tbody>
                {shownPayments.length === 0 && (
                  <tr><td colSpan={7}><div className="fx-empty">No payments recorded in {viewCur} yet.</div></td></tr>
                )}
                {shownPayments.map((p, i) => (
                  <tr key={p.payment_id || p.id || i}>
                    <td>{shortDate(p.payment_date || p.created_at)}</td>
                    <td><span className={'fx-pill ' + pillClass(p.payment_method)}>{p.payment_method || '—'}</span></td>
                    <td>{p.insurance_provider || '—'}</td>
                    <td className="fx-mono" style={{ fontSize: '.74rem' }}>{p.reference || '—'}</td>
                    <td>{p.description || p.notes || '—'}</td>
                    <td className="amt">{fmt2(p.amount, paymentCurrency(p))}</td>
                    <td style={{ fontSize: '.78rem', color: 'var(--muted)' }}>{p.recorded_by || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Record payment drawer */}
      {showPaymentModal && (
        <div className="fx-drawer" onClick={() => setShowPaymentModal(false)}>
          <div className="fx-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="fx-pay-title" ref={payPanelRef} onClick={(e) => e.stopPropagation()}>
            <div className="fx-drawer-head">
              <div>
                <h3 id="fx-pay-title"><IcoCard w={15} sw={2} /> Record payment</h3>
                <p>Receipts feed straight into the statement.</p>
              </div>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setShowPaymentModal(false)}><IcoClose w={16} /></button>
            </div>
            <form id="fx-pay-form" className="fx-drawer-body" onSubmit={handleRecordPayment} noValidate>
              <div className="fx-grid3">
                <div className="fx-field"><label htmlFor="pDate">Date</label><input id="pDate" className="fx-input" type="date" required value={paymentForm.date} onChange={(e) => setPaymentForm((p) => ({ ...p, date: e.target.value }))} /></div>
                <div className="fx-field"><label htmlFor="pCurrency">Currency</label><select id="pCurrency" className="fx-input" value={paymentForm.payment_method === 'M-Pesa' ? 'KES' : paymentForm.currency} disabled={paymentForm.payment_method === 'M-Pesa'} onChange={(e) => setPaymentForm((p) => ({ ...p, currency: e.target.value }))}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
                <div className="fx-field"><label htmlFor="pMethod">Method</label><select id="pMethod" className="fx-input" value={paymentForm.payment_method} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_method: e.target.value, ...(e.target.value === 'M-Pesa' ? { currency: 'KES' } : {}) }))}><option>Cash</option><option>M-Pesa</option><option>Insurance</option></select></div>
              </div>
              {paymentForm.payment_method === 'Insurance' && (
                <div className="fx-field"><label htmlFor="pIns">Name of insurance *</label><input id="pIns" className="fx-input" placeholder="e.g. CIC Insurance, Jubilee, Britam" value={paymentForm.insurance_provider} onChange={(e) => setPaymentForm((p) => ({ ...p, insurance_provider: e.target.value }))} required /></div>
              )}
              <div className="fx-grid2">
                <div className="fx-field"><label htmlFor="pRef">Reference number</label><input id="pRef" className="fx-input" placeholder="e.g. QXR89YU72" required value={paymentForm.reference} onChange={(e) => setPaymentForm((p) => ({ ...p, reference: e.target.value }))} /></div>
                <div className="fx-field"><label htmlFor="pAmount">Amount</label><input id="pAmount" className="fx-input" type="number" min="0" step="any" placeholder="0.00" required value={paymentForm.amount} onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))} /></div>
              </div>
              <div className="fx-field"><label htmlFor="pDesc">Description / notes (optional)</label><input id="pDesc" className="fx-input" placeholder="e.g. Facility fee, coffin, embalming…" value={paymentForm.description} onChange={(e) => setPaymentForm((p) => ({ ...p, description: e.target.value }))} /></div>
            </form>
            <div className="fx-drawer-foot">
              <button type="button" className="fx-btn fx-btn-ghost" onClick={() => setShowPaymentModal(false)}>Cancel</button>
              <button type="submit" form="fx-pay-form" className="fx-btn fx-btn-primary" disabled={isRecording}>{isRecording ? 'Saving…' : 'Save payment'}</button>
            </div>
          </div>
        </div>
      )}
      {showPaymentLinkModal && (
        <div className="fx-drawer" onClick={() => setShowPaymentLinkModal(false)}>
          <div className="fx-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="fx-payment-link-title" onClick={(e) => e.stopPropagation()}>
            <div className="fx-drawer-head">
              <div>
                <h3 id="fx-payment-link-title"><IcoCard w={15} sw={2} /> Share M-Pesa payment</h3>
                <p>Families can open this link or scan the QR to pay this deceased’s outstanding KES balance.</p>
              </div>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setShowPaymentLinkModal(false)}><IcoClose w={16} /></button>
            </div>
            <div className="fx-drawer-body">
              {paymentLinkLoading && <p role="status">Creating a secure payment link…</p>}
              {paymentLinkError && <p role="alert" style={{ color: 'var(--red)' }}>{paymentLinkError}</p>}
              {paymentLinkUrl && (
                <div className="fx-payment-link-qr">
                  <QRCodeSVG value={paymentLinkUrl} size={200} level="M" aria-label="QR code for the deceased-specific payment page" />
                  <p className="fx-payment-link-note">
                    {dName || 'Deceased'} · Balance {fmt0(kesBalanceDue, 'KES')}
                    {paymentLinkExpiresAt ? ` · Expires ${shortDate(paymentLinkExpiresAt)}` : ''}
                  </p>
                  <div className="fx-payment-link-url">
                    <input className="fx-input" aria-label="Payment link" value={paymentLinkUrl} readOnly onFocus={(event) => event.target.select()} />
                    <button type="button" className="fx-btn fx-btn-ghost" onClick={copyPaymentLink}>Copy</button>
                  </div>
                  <button type="button" className="fx-btn fx-btn-primary" onClick={sharePaymentLink}>Share link</button>
                </div>
              )}
            </div>
            <div className="fx-drawer-foot">
              <button type="button" className="fx-btn fx-btn-ghost" onClick={() => setShowPaymentLinkModal(false)}>Close</button>
              <button type="button" className="fx-btn fx-btn-primary" disabled={paymentLinkLoading} onClick={createPaymentLink}>
                {paymentLinkLoading ? 'Creating…' : 'Create new link'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showStkPush && (
        <DeceasedStkPushModal
          deceased={deceased}
          nextOfKin={nextOfKin}
          initialAmount={mpesaBalanceDue}
          maxAmount={kesBalanceDue}
          paymentRequestUrl={`/payments/${encodeURIComponent(deceasedId)}/stkpush`}
          tenantSlug={paymentTenantSlug}
          onPaymentReceived={() => {
            loadPayments();
            window.setTimeout(loadPayments, 1500);
            if (onDataChanged) onDataChanged();
          }}
          onClose={() => {
            setShowStkPush(false);
            loadPayments();
            if (onDataChanged) onDataChanged();
          }}
        />
      )}
    </div>
  );
};

export default FinancialsTab;
