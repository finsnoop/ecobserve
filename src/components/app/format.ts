/** Kilograms → a readable "x.x t" or "x kg" pair. */
export function formatKg(kg: number | null | undefined): { value: string; unit: string } {
  if (kg == null || !Number.isFinite(Number(kg))) return { value: '—', unit: '' };
  const n = Number(kg);
  if (Math.abs(n) >= 1000) return { value: (n / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }), unit: 't CO₂e' };
  return { value: Math.round(n).toLocaleString(), unit: 'kg CO₂e' };
}

export const MODE_LABEL: Record<string, string> = { estimate: 'Estimate', plan: 'Plan', measure: 'Measured' };
export const modeTone = (mode?: string): 'accent' | 'olive' | 'amber' | 'neutral' => (mode === 'measure' ? 'accent' : mode === 'plan' ? 'olive' : mode === 'estimate' ? 'amber' : 'neutral');
