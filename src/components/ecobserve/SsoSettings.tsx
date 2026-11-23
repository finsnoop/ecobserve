import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { ssoApi } from '@/services/api';

/** Settings → Single sign-on (Enterprise owners and admins). Hidden for everyone else. */
const SsoSettings: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ issuerUrl: '', clientId: '', clientSecret: '', enabled: false, enforceSso: false });
  const [domain, setDomain] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const apply = (d: any) => {
    setData(d);
    if (d?.sso) setForm((f) => ({ ...f, issuerUrl: d.sso.issuer_url, clientId: d.sso.client_id, enabled: d.sso.enabled, enforceSso: d.sso.enforce_sso, clientSecret: '' }));
  };
  useEffect(() => { ssoApi.get().then((r) => { if (r.data) apply(r.data); }); }, []);
  if (!data) return null;

  const run = async (p: Promise<any>, ok: string) => {
    setErr(null); setMsg(null);
    const r = await p;
    if (r.error) setErr(r.error); else { apply(r.data); setMsg(ok); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-gray-600" /><h3 className="text-sm font-semibold text-gray-900">Single sign-on (OpenID Connect)</h3></div>
      <p className="text-xs text-gray-600">1. Verify your email domain with a DNS TXT record. 2. Register EcobServe in your identity provider (Entra ID, Google Workspace, Okta) with redirect URI <code className="break-all">{data.callbackUrl}</code>. 3. Enter the issuer URL, client ID and secret, and enable.</p>

      <div className="space-y-2">
        {data.domains.map((d: any) => (
          <div key={d.id} className="rounded-lg border border-gray-200 p-2 text-xs">
            <div className="flex items-center gap-2">
              <b className="flex-1">{d.domain}</b>
              {d.verified_at ? <span className="text-emerald-700">verified</span> : <button onClick={() => run(ssoApi.verifyDomain(d.id), 'Domain verified.')} className="underline">Check DNS</button>}
              <button onClick={() => run(ssoApi.removeDomain(d.id), 'Domain removed.')} className="text-red-600 underline">Remove</button>
            </div>
            {!d.verified_at && <p className="mt-1 text-gray-600">Add a TXT record on {d.domain}: <code className="break-all">{d.txtRecord}</code></p>}
          </div>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); run(ssoApi.addDomain(domain), 'Domain added.').then(() => setDomain('')); }} className="flex gap-2">
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="yourcompany.co.za" className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
          <button disabled={!domain} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50">Add domain</button>
        </form>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <input value={form.issuerUrl} onChange={(e) => setForm({ ...form, issuerUrl: e.target.value })} placeholder="Issuer URL (https://…)" className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
        <input value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} placeholder="Client ID" className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
        <input value={form.clientSecret} onChange={(e) => setForm({ ...form, clientSecret: e.target.value })} type="password" autoComplete="off" placeholder={data.sso ? 'Client secret (leave blank to keep)' : 'Client secret'} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-700">
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> Enable SSO</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.enforceSso} disabled={!form.enabled} onChange={(e) => setForm({ ...form, enforceSso: e.target.checked })} /> Require SSO for verified domains (no passwords)</label>
        <button onClick={() => run(ssoApi.save({ ...form, clientSecret: form.clientSecret || undefined }), 'SSO settings saved.')} className="rounded-md bg-emerald-700 px-3 py-1.5 text-white">Save</button>
      </div>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {err && <p className="text-sm text-red-700">{err}</p>}
    </div>
  );
};

export default SsoSettings;
