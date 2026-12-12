/**
 * The user's workspace in progress (per user and organisation): calculator inputs, journey
 * steps and cost figures. Validated before it is stored; nothing here is computed from it.
 */
import { query } from '../config/database';
import { checkInputs, MeasurementError } from './measurement.service';
import { isUuid } from '../utils/ownership';

export class WorkspaceError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export const MAX_STATE_BYTES = 64 * 1024;
const STEPS = ['plan', 'measure', 'improve', 'save', 'certify'] as const;
const COST_KEYS = ['electricityTariffPerKwh', 'carbonPricePerTonne'] as const;

export interface WorkspaceState {
  progress?: Partial<Record<(typeof STEPS)[number], boolean>> & { savedEventId?: string; savedEventName?: string };
  inputs?: unknown;
  costs?: Partial<Record<(typeof COST_KEYS)[number], number>> & { currency?: string };
  format?: { remoteSharePct?: number; hoursPerDay?: number };
}

const isNum = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

export function validateState(raw: unknown): WorkspaceState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new WorkspaceError('state must be an object');
  if (Buffer.byteLength(JSON.stringify(raw)) > MAX_STATE_BYTES) throw new WorkspaceError('state is too large');
  const allowed = new Set(['progress', 'inputs', 'costs', 'format']);
  for (const k of Object.keys(raw)) if (!allowed.has(k)) throw new WorkspaceError(`Unknown field "${k}"`);
  const s = raw as WorkspaceState;

  if (s.progress !== undefined) {
    if (typeof s.progress !== 'object' || s.progress === null) throw new WorkspaceError('progress must be an object');
    for (const [k, v] of Object.entries(s.progress)) {
      if ((STEPS as readonly string[]).includes(k)) { if (typeof v !== 'boolean') throw new WorkspaceError(`progress.${k} must be true or false`); }
      else if (k === 'savedEventId') { if (v !== undefined && v !== null && !isUuid(v)) throw new WorkspaceError('progress.savedEventId must be an event id'); }
      else if (k === 'savedEventName') { if (v !== undefined && v !== null && (typeof v !== 'string' || v.length > 255)) throw new WorkspaceError('progress.savedEventName is invalid'); }
      else throw new WorkspaceError(`Unknown field "progress.${k}"`);
    }
  }
  if (s.inputs !== undefined && s.inputs !== null) {
    try { checkInputs(s.inputs); } catch (e) {
      if (e instanceof MeasurementError) throw new WorkspaceError(`inputs: ${e.message}`);
      throw e;
    }
  }
  if (s.costs !== undefined) {
    if (typeof s.costs !== 'object' || s.costs === null) throw new WorkspaceError('costs must be an object');
    for (const [k, v] of Object.entries(s.costs)) {
      if (k === 'currency') { if (typeof v !== 'string' || !/^[A-Z]{3}$/.test(v)) throw new WorkspaceError('costs.currency must be a 3-letter code'); }
      else if ((COST_KEYS as readonly string[]).includes(k)) { if (v !== null && !isNum(v, 1e6)) throw new WorkspaceError(`costs.${k} must be a number from 0 to 1,000,000`); }
      else throw new WorkspaceError(`Unknown field "costs.${k}"`);
    }
  }
  if (s.format !== undefined) {
    if (typeof s.format !== 'object' || s.format === null) throw new WorkspaceError('format must be an object');
    const { remoteSharePct, hoursPerDay, ...rest } = s.format;
    if (Object.keys(rest).length) throw new WorkspaceError('Unknown field in format');
    if (remoteSharePct !== undefined && !isNum(remoteSharePct, 100)) throw new WorkspaceError('format.remoteSharePct must be from 0 to 100');
    if (hoursPerDay !== undefined && !isNum(hoursPerDay, 24)) throw new WorkspaceError('format.hoursPerDay must be from 0 to 24');
  }
  return s;
}

export async function getState(userId: string, organizationId: string): Promise<{ state: WorkspaceState; updatedAt: string | null }> {
  const rows = await query<{ state: WorkspaceState; updated_at: string }>(
    'SELECT state, updated_at FROM workspace_state WHERE user_id = $1 AND organization_id = $2', [userId, organizationId]);
  return rows[0] ? { state: rows[0].state, updatedAt: rows[0].updated_at } : { state: {}, updatedAt: null };
}

export async function putState(userId: string, organizationId: string, raw: unknown) {
  const state = validateState(raw);
  // A saved event id must belong to this organisation.
  const eventId = state.progress?.savedEventId;
  if (eventId) {
    const own = await query('SELECT 1 FROM events WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL', [eventId, organizationId]);
    if (!own.length) throw new WorkspaceError('progress.savedEventId is not an event of this organisation');
  }
  const rows = await query<{ updated_at: string }>(
    `INSERT INTO workspace_state (user_id, organization_id, state, updated_at) VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id, organization_id) DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()
     RETURNING updated_at`,
    [userId, organizationId, JSON.stringify(state)]);
  return { state, updatedAt: rows[0].updated_at };
}

export async function clearState(userId: string, organizationId: string) {
  await query('DELETE FROM workspace_state WHERE user_id = $1 AND organization_id = $2', [userId, organizationId]);
}
