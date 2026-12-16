import React, { useMemo, useState } from 'react';
import { ChevronDown, TrendingUp } from 'lucide-react';

const PALETTE = ['#5F0F40', '#00296B', '#a8440e', '#166534', '#7b3d69', '#526db0'];
const numberFormat = new Intl.NumberFormat('en-KE', { maximumFractionDigits: 2 });

const dateKey = (value) => {
  if (!value) return null;
  const text = String(value).trim();
  const prefix = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (prefix && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) return prefix[1];
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const addDays = (key, days) => {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

const weekStart = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  return addDays(key, -((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7));
};

const shortDate = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
};

export default function ChemicalUsageCharts({ transactions = [], chemicals = [], branches = [] }) {
  const [weeks, setWeeks] = useState(8);
  const [focusBranch, setFocusBranch] = useState('all');
  const [unitFilter, setUnitFilter] = useState('');

  const units = useMemo(() => [...new Set(
    [...chemicals, ...transactions]
      .map((item) => String(item.unit || '').trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b)), [chemicals, transactions]);
  const selectedUnit = units.includes(unitFilter)
    ? unitFilter
    : units.find((unit) => /^(l|lit(er|re)s?)$/i.test(unit)) || units[0] || '';

  const branchRows = useMemo(() => branches.map((branch, index) => ({
    key: String(branch.slug || branch.id),
    name: branch.name || 'Branch',
    color: PALETTE[index % PALETTE.length],
  })), [branches]);
  const today = dateKey(new Date());
  const currentWeek = weekStart(today);
  const firstWeek = addDays(currentWeek, -(weeks - 1) * 7);
  const weekKeys = Array.from({ length: weeks }, (_, index) => addDays(firstWeek, index * 7));
  const weekIndexes = new Map(weekKeys.map((key, index) => [key, index]));
  const seriesByBranch = new Map(branchRows.map((branch) => [
    branch.key,
    { ...branch, values: Array(weeks).fill(0), total: 0 },
  ]));

  transactions.forEach((transaction) => {
    if (transaction.transaction_type !== 'consumed') return;
    if (String(transaction.unit || '').trim() !== selectedUnit) return;
    const key = dateKey(transaction.created_at);
    const index = key ? weekIndexes.get(weekStart(key)) : null;
    if (index == null) return;

    const branchKey = String(transaction.branch_slug || transaction.branch_id || '');
    let branch = seriesByBranch.get(branchKey)
      || [...seriesByBranch.values()].find((row) => row.name === transaction.branch_name);
    if (!branch) {
      branch = {
        key: branchKey || String(transaction.branch_name || 'unknown'),
        name: transaction.branch_name || `Branch ${transaction.branch_id || ''}`.trim(),
        color: PALETTE[seriesByBranch.size % PALETTE.length],
        values: Array(weeks).fill(0),
        total: 0,
      };
      seriesByBranch.set(branch.key, branch);
    }

    const quantity = Number(transaction.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    branch.values[index] += quantity;
    branch.total += quantity;
  });

  const series = [...seriesByBranch.values()].map((branch) => ({
    ...branch,
    values: branch.values.map((value) => Math.round(value * 100) / 100),
    total: Math.round(branch.total * 100) / 100,
  }));
  const ranked = [...series].sort((a, b) => b.total - a.total);
  const visible = series.filter((branch) => focusBranch === 'all' || branch.key === focusBranch);
  const total = ranked.reduce((sum, branch) => sum + branch.total, 0);
  const maximum = Math.max(1, ...visible.flatMap((branch) => branch.values));
  const ticks = [maximum, maximum * 0.75, maximum / 2, maximum * 0.25, 0];
  const leaders = ranked.filter((branch) => branch.total > 0 && branch.total === ranked[0]?.total);
  const currentWeekUsage = ranked.reduce((sum, branch) => sum + branch.values[weeks - 1], 0);
  const labelIndexes = [...new Set([0, Math.floor((weeks - 1) / 2), weeks - 1])];

  return (
    <section className="chemical-usage-charts" aria-labelledby="chemical-usage-title">
      <div className="chemical-usage-heading">
        <div>
          <h2 id="chemical-usage-title">Chemical consumption</h2>
          <p>Recorded usage only; receipts and transfers are excluded.</p>
        </div>
        <label>
          <span>Unit</span>
          <select aria-label="Consumption unit" value={selectedUnit} onChange={(event) => setUnitFilter(event.target.value)} disabled={!units.length}>
            {units.map((unit) => <option value={unit} key={unit}>{unit}</option>)}
            {!units.length && <option value="">No units</option>}
          </select>
        </label>
      </div>

      <div className="chemical-usage-grid">
        <section className="chemical-usage-panel" aria-labelledby="chemical-weekly-title">
          <div className="chemical-chart-title">
            <div>
              <h3 id="chemical-weekly-title">Weekly usage trend</h3>
              <p>{selectedUnit ? `Quantity used per week (${selectedUnit})` : 'No inventory units available'}</p>
            </div>
            <div className="chemical-chart-controls">
              <select aria-label="Consumption date range" value={weeks} onChange={(event) => setWeeks(Number(event.target.value))}>
                {[4, 8, 12].map((range) => <option value={range} key={range}>Last {range} weeks</option>)}
              </select>
              <select aria-label="Filter trend by branch" value={focusBranch} onChange={(event) => setFocusBranch(event.target.value)}>
                <option value="all">All branches</option>
                {series.map((branch) => <option value={branch.key} key={branch.key}>{branch.name}</option>)}
              </select>
            </div>
          </div>

          <div className="chemical-chart-legend">
            {visible.map((branch) => <span key={branch.key}><i style={{ background: branch.color }} />{branch.name}</span>)}
          </div>

          <div className="chemical-line-chart">
            <div className="chemical-chart-y-axis" aria-hidden="true">
              {ticks.map((tick, index) => <span key={index} style={{ top: `${index * 25}%` }}>{numberFormat.format(tick)}</span>)}
            </div>
            <div className="chemical-chart-plot">
              {ticks.map((tick, index) => <div className="chemical-chart-gridline" key={index} style={{ top: `${index * 25}%` }} />)}
              <svg viewBox="0 0 500 144" preserveAspectRatio="none" role="img" aria-label={`Weekly chemical usage in ${selectedUnit || 'inventory units'}`}>
                {visible.map((branch) => {
                  const points = branch.values.map((quantity, index) => [
                    index * 500 / Math.max(1, weeks - 1),
                    144 * (1 - quantity / maximum),
                  ]);
                  return (
                    <g key={branch.key} stroke={branch.color}>
                      <polyline points={points.map((point) => point.join(',')).join(' ')} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2.5" strokeLinejoin="round" />
                      {points.map(([x, y], index) => <circle key={index} cx={x} cy={y} r="3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" fill="white" />)}
                    </g>
                  );
                })}
              </svg>
            </div>
            <div />
            <div className="chemical-chart-x-axis">
              {labelIndexes.map((index) => <span key={index}>{shortDate(weekKeys[index])} – {shortDate(addDays(weekKeys[index], 6))}</span>)}
            </div>
          </div>
          {total === 0 && <p className="chemical-chart-empty">No usage recorded for this unit and period.</p>}
          <details className="chemical-weekly-values">
            <summary><ChevronDown size={15} /> View weekly values</summary>
            <ul>{visible.map((branch) => (
              <li key={branch.key}>
                <strong>{branch.name}:</strong>{' '}
                {branch.values.map((value, index) => `${shortDate(weekKeys[index])}: ${numberFormat.format(value)} ${selectedUnit}`).join(' · ')}
              </li>
            ))}</ul>
          </details>
        </section>

        <section className="chemical-usage-panel" aria-labelledby="chemical-branch-usage-title">
          <h3 id="chemical-branch-usage-title">Consumption by branch</h3>
          <p className="chemical-branch-total">{numberFormat.format(total)} {selectedUnit} used across all branches</p>
          <ol className="chemical-branch-bars">
            {ranked.map((branch) => (
              <li key={branch.key}>
                <div><strong>{branch.name}</strong><span>{numberFormat.format(branch.total)} {selectedUnit}</span></div>
                <span className="chemical-branch-track">
                  <span style={{
                    width: `${ranked[0]?.total ? branch.total / ranked[0].total * 100 : 0}%`,
                    background: branch.color,
                  }} />
                </span>
              </li>
            ))}
          </ol>
          <p className="chemical-branch-insight">
            {leaders.length === 1
              ? <><strong>{leaders[0].name}</strong> recorded the most usage.</>
              : leaders.length
                ? <><strong>{leaders.map((branch) => branch.name).join(', ')}</strong> are tied for the most usage.</>
                : 'No usage recorded in this period.'}
          </p>
          <p className="chemical-latest-week"><TrendingUp size={15} /><strong>{numberFormat.format(currentWeekUsage)} {selectedUnit}</strong> used in the current week.</p>
        </section>
      </div>

      <style>{`
        .chemical-usage-charts { display:grid;gap:12px;margin:0 0 20px; }
        .chemical-usage-heading,.chemical-chart-title { display:flex;align-items:flex-end;justify-content:space-between;gap:12px; }
        .chemical-usage-heading h2 { font-size:20px;font-weight:800;letter-spacing:-.03em; }
        .chemical-usage-heading p,.chemical-chart-title p,.chemical-branch-total { margin-top:4px;color:#6b7280;font-size:12px; }
        .chemical-usage-heading label,.chemical-chart-controls { display:flex;align-items:flex-end;gap:8px; }
        .chemical-usage-heading label { display:grid;gap:4px;color:#6b7280;font-size:10px;font-weight:700; }
        .chemical-usage-heading select,.chemical-chart-controls select { min-height:38px;max-width:100%;padding:0 10px;border:1px solid #e5e7eb;border-radius:9px;background:#fff;color:#374151;font-size:12px; }
        .chemical-usage-grid { display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px; }
        .chemical-usage-panel { min-width:0;padding:18px;border:1px solid #e5e7eb;border-radius:16px;background:#fff;box-shadow:0 2px 8px rgba(47,18,56,.035); }
        .chemical-usage-panel h3 { font-size:15px;font-weight:800;letter-spacing:-.02em; }
        .chemical-chart-legend { display:flex;flex-wrap:wrap;gap:12px;margin-top:15px; }
        .chemical-chart-legend span { display:inline-flex;align-items:center;gap:6px;color:#6b7280;font-size:11px; }
        .chemical-chart-legend i { width:9px;height:9px;border-radius:50%; }
        .chemical-line-chart { display:grid;grid-template-columns:34px minmax(0,1fr);gap:8px;margin-top:16px; }
        .chemical-chart-y-axis { position:relative;height:144px;color:#6b7280;font-size:10px;text-align:right; }
        .chemical-chart-y-axis span { position:absolute;right:0;transform:translateY(-50%); }
        .chemical-chart-plot { position:relative;height:144px; }
        .chemical-chart-gridline { position:absolute;right:0;left:0;border-top:1px solid #eee9f0; }
        .chemical-chart-plot svg { position:absolute;inset:0;width:100%;height:100%;overflow:visible; }
        .chemical-chart-x-axis { grid-column:2;display:flex;justify-content:space-between;gap:6px;margin-top:8px;color:#6b7280;font-size:10px; }
        .chemical-chart-x-axis span { white-space:nowrap; }
        .chemical-chart-empty { margin:12px 0 0 42px;color:#6b7280;font-size:11px; }
        .chemical-weekly-values { margin-top:8px;color:#6b7280;font-size:11px; }
        .chemical-weekly-values summary { display:flex;align-items:center;gap:6px;min-height:38px;cursor:pointer;color:#5F0F40;font-weight:750; }
        .chemical-weekly-values ul { display:grid;gap:7px;margin:0;padding:10px 0 0;border-top:1px solid #e5e7eb;list-style:none; }
        .chemical-branch-total { margin-top:5px; }
        .chemical-branch-bars { display:grid;gap:15px;margin:19px 0 0;padding:0;list-style:none; }
        .chemical-branch-bars li > div { display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:12px; }
        .chemical-branch-bars li > div span { font-weight:750;font-variant-numeric:tabular-nums;white-space:nowrap; }
        .chemical-branch-track { display:block;height:9px;overflow:hidden;border-radius:999px;background:#f1ebf3; }
        .chemical-branch-track > span { display:block;height:100%;border-radius:inherit; }
        .chemical-branch-insight { margin-top:20px;padding:10px 11px;border-radius:9px;background:#f7eff6;color:#5F0F40;font-size:11px;line-height:1.45; }
        .chemical-latest-week { display:flex;align-items:center;gap:6px;margin-top:14px;color:#6b7280;font-size:11px; }
        .chemical-latest-week svg { color:#5F0F40; }
        @media(max-width:980px) { .chemical-usage-grid { grid-template-columns:1fr; } }
        @media(max-width:600px) { .chemical-usage-heading,.chemical-chart-title { align-items:flex-start;flex-direction:column; }.chemical-usage-heading { align-items:stretch; }.chemical-chart-controls { flex-wrap:wrap; }.chemical-chart-x-axis { font-size:9px; }.chemical-usage-panel { padding:14px; } }
      `}</style>
    </section>
  );
}