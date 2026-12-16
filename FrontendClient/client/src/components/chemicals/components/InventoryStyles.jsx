import styled from 'styled-components';

export const DashboardShell = styled.div`
  --chem-ink:#0c0b0f; --chem-muted:#6b7280; --chem-line:#e5e7eb;
  min-height:100vh; background:#fff; color:var(--chem-ink);
  font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  h1,h2,h3,p { margin:0; } button,input,select,textarea { font:inherit; } button { cursor:pointer; }
  .eyebrow { display:flex;align-items:center;gap:7px;color:#5F0F40;font-size:11px;font-weight:800;letter-spacing:.12em;margin-bottom:9px; }
  .error-banner { display:flex;align-items:center;gap:10px;padding:13px 15px;margin:0 0 18px;border:1px solid #f4c9c4;border-radius:12px;color:#a5382e;background:#fff3f1;font-size:13px; }
  .error-banner span { flex:1; } .error-banner button { border:0;color:inherit;background:none;font-weight:750; }
  .dashboard-layout { display:grid;grid-template-columns:minmax(230px,285px) minmax(0,1fr);align-items:start;gap:20px;margin-top:20px; }
  .inventory-main { min-width:0;display:grid;gap:18px; }
  .panel { background:#fff;border:1px solid var(--chem-line);border-radius:17px;box-shadow:0 2px 8px rgba(47,18,56,.035); }
  .panel-heading { display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:20px 21px 14px; }
  .panel-heading h2 { font-size:16px;font-weight:780;letter-spacing:-.02em; }
  .panel-heading p { color:var(--chem-muted);font-size:12px;margin-top:5px; }
  .spin { animation:chem-spin .8s linear infinite; } @keyframes chem-spin { to { transform:rotate(360deg); } }
  &.chem-modern-shell { width:100%; }
  .chem-content { width:100%;max-width:1560px;margin:0 auto;padding:clamp(18px,3vw,36px); }
  .chem-topbar { min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:25px;padding:12px 0;border-bottom:1px solid var(--chem-line);background:#fff; }
  .chem-breadcrumb,.chem-date { display:flex;align-items:center;gap:8px;color:var(--chem-muted);font-size:12px; }
  .chem-breadcrumb strong { color:var(--chem-ink);font-weight:750; }
  .chem-date { font-weight:650;white-space:nowrap; }
  .staff-workspace { display:grid;gap:16px; }
  .staff-hero { min-height:112px;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:20px 22px;border-radius:16px;background:linear-gradient(135deg,#32163d,#612653);color:#fff; }
  .staff-hero > div span { display:inline-flex;align-items:center;gap:6px;color:#f2deef;font-size:10px;font-weight:800;letter-spacing:.08em; }.staff-hero h2 { margin-top:7px;font-size:24px;letter-spacing:-.04em; }
  .staff-hero label { display:grid;gap:7px;color:#f4e9f6;font-size:11px;font-weight:750; }.staff-hero select { min-width:180px;min-height:40px;padding:0 9px;border:1px solid #8a6684;border-radius:8px;background:#fff;color:#0c0b0f;font-size:12px; }
  .staff-request-cards { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px; }
  .staff-request-cards button { min-height:118px;display:flex;align-items:center;gap:13px;padding:18px;border:1px solid #e5e7eb;border-radius:16px;background:#fff;color:#0c0b0f;text-align:left;box-shadow:0 2px 8px rgba(47,18,56,.035); }.staff-request-cards button:hover { transform:translateY(-2px);border-color:#c9a9c2;box-shadow:0 8px 20px rgba(47,18,56,.08); }
  .staff-request-cards button > span { width:50px;height:50px;display:grid;place-items:center;flex:0 0 auto;border-radius:14px;background:transparent;color:#5F0F40; }
  .staff-request-cards button div { min-width:0;display:flex;flex:1;flex-direction:column; }.staff-request-cards strong { font-size:14px; }.staff-request-cards small { margin-top:5px;color:#7a8fa0;font-size:11px;line-height:1.35; }
  .staff-request-list ul,.transfer-panel ul { list-style:none;margin:0;padding:0 20px 10px; }.staff-request-list li,.transfer-panel li { min-height:60px;display:flex;align-items:center;gap:11px;padding:10px 0;border-top:1px solid #e5e7eb; }
  .staff-request-icon { width:32px;height:32px;display:grid;place-items:center;flex:0 0 auto;border-radius:9px;background:#f3e8f3;color:#5F0F40; }.staff-request-list li > div,.transfer-panel li > div { min-width:0;display:flex;flex:1;flex-direction:column; }.staff-request-list strong,.staff-request-list small,.transfer-panel strong,.transfer-panel small { display:block; }.staff-request-list strong,.transfer-panel strong { font-size:12px; }.staff-request-list small,.transfer-panel small { margin-top:4px;color:#6b7280;font-size:10px; }
  .staff-request-status { border-radius:999px;padding:5px 8px;background:#fff3df;color:#a66a1f;font-size:9px;font-weight:800;text-transform:capitalize; }.staff-request-status.confirmed,.staff-request-status.approved { background:#f3e8f3;color:#5F0F40; }.staff-request-status.collected { background:#e8f5e9;color:#166534; }
  .chemical-warning-panel { display:grid;grid-template-columns:190px minmax(0,1fr);gap:14px;margin:0 0 18px;padding:14px;border:1px solid #efc98a;border-radius:16px;background:#fffaf2; }
  .chemical-warning-heading { display:flex;align-items:flex-start;gap:9px;padding:5px; }.chemical-warning-heading > span { width:34px;height:34px;display:grid;place-items:center;flex:0 0 auto;border-radius:9px;background:#fff0ce;color:#a15c00; }.chemical-warning-heading h2 { color:#5d3a13;font-size:14px; }.chemical-warning-heading p { margin-top:4px;color:#92734e;font-size:10px;line-height:1.35; }
  .chemical-warning-list { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px; }
  .chemical-warning-list button { min-width:0;min-height:58px;display:flex;align-items:center;gap:9px;padding:8px 10px;border:1px solid #eeddbf;border-radius:11px;background:#fff;color:#0c0b0f;text-align:left; }.chemical-warning-list button:hover { border-color:#ddb96f;background:#fffefa; }
  .chemical-warning-icon { width:32px;height:32px;display:grid;place-items:center;flex:0 0 auto;border-radius:9px; }.chemical-warning-icon.low { background:#fff0ce;color:#a15c00; }.chemical-warning-icon.request.pending { background:#FFEDD5;color:#E36414; }.chemical-warning-icon.request.confirmed,.chemical-warning-icon.request.approved { background:#EFF6FF;color:#00296B; }
  .chemical-warning-list button > span:nth-child(2) { min-width:0;display:flex;flex:1;flex-direction:column; }.chemical-warning-list strong,.chemical-warning-list small { overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }.chemical-warning-list strong { font-size:11px; }.chemical-warning-list small { margin-top:3px;color:#92734e;font-size:10px; }
  .staff-request-list li button,.transfer-panel li button { min-height:34px;display:inline-flex;align-items:center;gap:6px;border:1px solid #e5d7e3;border-radius:8px;padding:0 9px;background:#fff;color:#5F0F40;font-size:10px;font-weight:750; }.staff-request-list li button:hover,.transfer-panel li button:hover { background:#f8f1f7; }.staff-empty { padding:8px 20px 20px;color:#6b7280;font-size:12px; }
  .transfer-panel li > span { margin-left:auto;border-radius:999px;padding:5px 8px;background:#f3e8f3;color:#5F0F40;font-size:9px;font-weight:800;text-transform:capitalize; }
  @media(max-width:900px) { .chem-content { padding:18px 16px 28px; }.chem-topbar { margin-bottom:22px;padding:12px 0; }.staff-request-cards { grid-template-columns:repeat(2,minmax(0,1fr)); }.chemical-warning-panel { grid-template-columns:1fr; }.chemical-warning-list { grid-template-columns:1fr; } }
  @media(max-width:620px) { .staff-request-cards { grid-template-columns:1fr; }.staff-hero { align-items:flex-start;flex-direction:column; }.staff-hero select { width:100%; }.staff-request-list li,.transfer-panel li { align-items:flex-start;flex-wrap:wrap; }.staff-request-status { margin-left:43px; }.chemical-warning-list button > svg { display:none; }.chem-topbar { align-items:flex-start;flex-direction:column;gap:7px; } }
  @media(max-width:900px) { .dashboard-layout { grid-template-columns:1fr; } }
  @media(max-width:620px) { padding:16px 12px; }
`;

export const PageHeader = styled.header`
  display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:22px;
  h1 { font-size:clamp(28px,3vw,36px);line-height:1.15;letter-spacing:-.045em;font-weight:820; }
  p { color:#6b7280;font-size:14px;margin-top:7px; }
  @media(max-width:760px) { align-items:flex-start;flex-direction:column; }
`;

export const HeaderActions = styled.div`
  display:flex;gap:9px;flex-wrap:wrap;
  @media(max-width:520px) { width:100%; > button { flex:1;justify-content:center; } }
`;

const ButtonBase = styled.button`
  display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 14px;border-radius:10px;font-size:13px;font-weight:720;
  transition:transform .16s ease,box-shadow .16s ease,background .16s ease;
  &:hover:not(:disabled) { transform:translateY(-1px); } &:disabled { opacity:.65;cursor:wait; }
`;

export const PrimaryButton = styled(ButtonBase)`
  color:#fff;border:1px solid #5F0F40;background:#5F0F40;box-shadow:0 4px 11px rgba(95,15,64,.15);
  &:hover:not(:disabled) { background:#771850; }
`;

export const SecondaryButton = styled(ButtonBase)`
  color:#374151;border:1px solid #e5e7eb;background:#fff;
  &:hover:not(:disabled) { background:#faf8fb; }
`;
