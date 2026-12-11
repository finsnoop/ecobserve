import { Building2, CalendarDays, ChartNoAxesCombined, Compass, type LucideIcon } from 'lucide-react';

/** A consistent visual identity for each subscription tier. */
export function getPlanIcon(code: string): LucideIcon {
  if (code.includes('explorer')) return Compass;
  if (code.includes('planner')) return CalendarDays;
  if (code.includes('impact')) return ChartNoAxesCombined;
  return Building2;
}
