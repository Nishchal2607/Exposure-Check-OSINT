'use client';

const C = 2 * Math.PI * 56;

export default function Gauge({ score }) {
  const has = score !== null && score !== undefined && !Number.isNaN(score);
  const frac = has ? Math.max(0, Math.min(1, (100 - score) / 100)) : 0;
  const offset = has ? C * (1 - frac) : C;
  const stroke = !has ? '#94A6C8' : score < 40 ? '#F87171' : score < 70 ? '#FBBF24' : '#34D399';

  return (
    <div style={{ position: 'relative', width: 130, height: 130, flex: '0 0 auto' }}>
      <svg viewBox="0 0 130 130" width="130" height="130">
        <circle cx="65" cy="65" r="56" fill="none" stroke="#1A2743" strokeWidth="11" />
        <circle
          cx="65" cy="65" r="56" fill="none" stroke={stroke} strokeWidth="11"
          strokeLinecap="round" strokeDasharray={C} strokeDashoffset={offset}
          transform="rotate(-90 65 65)"
          style={{ transition: 'stroke-dashoffset .9s ease, stroke .4s' }}
        />
        <text x="65" y="62" textAnchor="middle" fontSize="26" fontWeight="800" fill="#E5EDFF">
          {has ? score : '\u2013'}
        </text>
        <text x="65" y="82" textAnchor="middle" fontSize="10" fill="#94A6C8">exposure score</text>
      </svg>
    </div>
  );
}
