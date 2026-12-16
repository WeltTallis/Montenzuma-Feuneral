import React from 'react';
import { ChevronRight } from 'lucide-react';
import './warning-card.css';

export default function WarningCard({
  title,
  badge,
  value,
  meta,
  progress,
  foot,
  action,
  tone = 'warning',
  Icon,
  onClick,
}) {
  const percent = Math.max(0, Math.min(100, Number(progress) || 0));

  return (
    <button
      type="button"
      className={`warning-card warning-card--${tone}`}
      onClick={onClick}
    >
      <span className="warning-card__top">
        <span className="warning-card__title">
          {Icon && <span className="warning-card__icon"><Icon size={17} /></span>}
          <strong>{title}</strong>
        </span>
        <span className="warning-card__badge"><i />{badge}</span>
      </span>
      <span className="warning-card__stat">
        <strong>{value}</strong>
        <span>{meta}</span>
      </span>
      <span
        className="warning-card__progress"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={percent}
        aria-label={`${title} level`}
      >
        <span style={{ width: `${percent}%` }} />
      </span>
      <span className="warning-card__foot">{foot}</span>
      <span className="warning-card__action">{action}<ChevronRight size={14} /></span>
    </button>
  );
}
