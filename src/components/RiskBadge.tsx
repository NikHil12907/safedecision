import { AlertOctagon, AlertTriangle, ShieldCheck } from 'lucide-react';
import type { RiskLevel } from '../../shared/types.js';

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  size?: 'sm' | 'lg';
}

export function RiskBadge({ level, score, size = 'lg' }: RiskBadgeProps) {
  const config =
    level === 'LOW'
      ? {
          classes: 'bg-emerald-50 border-emerald-300 text-emerald-900',
          icon: <ShieldCheck className={size === 'lg' ? 'h-6 w-6 text-emerald-700' : 'h-4 w-4 text-emerald-700'} aria-hidden="true" />,
          label: 'LOW RISK',
        }
      : level === 'MEDIUM'
        ? {
            classes: 'bg-amber-50 border-amber-300 text-amber-950',
            icon: <AlertTriangle className={size === 'lg' ? 'h-6 w-6 text-amber-700' : 'h-4 w-4 text-amber-700'} aria-hidden="true" />,
            label: 'MEDIUM RISK',
          }
        : {
            classes: 'bg-rose-50 border-rose-300 text-rose-950',
            icon: <AlertOctagon className={size === 'lg' ? 'h-6 w-6 text-rose-700' : 'h-4 w-4 text-rose-700'} aria-hidden="true" />,
            label: 'HIGH RISK',
          };

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border font-bold tracking-wide ${
        size === 'lg' ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'
      } ${config.classes}`}
      data-testid={`risk-badge-${level.toLowerCase()}`}
    >
      {config.icon}
      <span>{config.label}</span>
      {typeof score === 'number' && (
        <span className="font-semibold opacity-80">({score}/100)</span>
      )}
    </span>
  );
}
