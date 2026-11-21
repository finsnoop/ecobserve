import React, { useCallback, useEffect, useState } from 'react';
import { Key, Copy, Check, Shield } from 'lucide-react';
import { apiKeysApi } from '@/services/api';

/** Create, list and revoke organisation API keys (Enterprise; owners and admins). */
const ApiKeyManager: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [write, setWrite] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await apiKeysApi.list();
    if (r.data) setKeys(r.data.keys);
    else setError(r.error === 'Role required' ? 'Only organisation owners and admins can manage API keys.' : r.error || 'Could not load keys');
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setError(null);
    const r = await apiKeysApi.create(name, write ? ['events:read', 'events:write'] : ['events:read']);
    if (!r.data) { setError(r.error || 'Could not create key'); return; }
    setSecret(r.data.secret);
    setName('');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="text-sm text-gray-700">Key name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ticketing integration" className="mt-1 block rounded-lg border border-gray-300 px-3 py-2 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
          <input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} /> Allow writes
        </label>
        <button onClick={create} disabled={!name.trim()} className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50 inline-flex items-center gap-2">
          <Key className="w-4 h-4" /> Create API key
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}

      {secret && (
        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Your new API key</span>
            <button onClick={() => { navigator.clipboard.writeText(secret); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="text-indigo-600 inline-flex items-center gap-1 text-sm">
              {copied ? <><Check className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}
            </button>
          </div>
          <code className="text-sm font-mono bg-white px-3 py-2 rounded border border-gray-200 block break-all">{secret}</code>
          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
            <Shield className="w-4 h-4 text-amber-600 mt-0.5" />
            <p className="text-xs text-amber-800">Store this key securely. It is shown only once; EcobServe keeps only a hash of it.</p>
          </div>
        </div>
      )}

      {keys.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500"><tr><th className="py-1">Name</th><th>Key</th><th>Scopes</th><th>Last used</th><th /></tr></thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k.id} className="border-t border-gray-100">
                <td className="py-2">{k.name}</td>
                <td className="font-mono text-xs">{k.key_prefix}…</td>
                <td className="text-xs">{(k.scopes || []).join(', ')}</td>
                <td className="text-xs">{k.revoked_at ? 'revoked' : k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'never'}</td>
                <td className="text-right">{!k.revoked_at && <button onClick={async () => { await apiKeysApi.revoke(k.id); load(); }} className="text-xs text-red-600 underline">Revoke</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-xs text-gray-500">Use as <code>Authorization: Bearer ek_live_…</code>. Keys can call <code>/api/events</code>, <code>/api/measurement</code> and <code>/api/exports</code> for your organisation only.</p>
    </div>
  );
};

export default ApiKeyManager;
