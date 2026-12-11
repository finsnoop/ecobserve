import React, { useEffect, useState } from 'react';
import { Download, Trash2, ShieldCheck, Loader2, History } from 'lucide-react';
import { privacyApi, clearSession } from '@/services/api';
import { getConsent, setConsent } from '@/lib/consent';

const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in',
  'auth.password_reset': 'Password reset',
  'auth.2fa_enabled': '2FA turned on',
  'auth.2fa_disabled': '2FA turned off',
  'event.create': 'Event created',
  'event.update': 'Event updated',
  'event.delete': 'Event deleted',
  'event.calculation_saved': 'Calculation saved',
  'certificate.issued': 'Certificate issued',
  'org.member_added': 'Member added',
  'org.member_removed': 'Member removed',
  'subscription.activated': 'Subscription activated',
  'subscription.downgraded': 'Subscription downgraded',
  'subscription.cancelled': 'Subscription cancelled',
  'data.export': 'Data exported',
  'account.delete': 'Account deleted',
  'api_key.created': 'API key created',
  'api_key.revoked': 'API key revoked',
  'org.benchmark_opt_out': 'Benchmark setting changed',
};

/** Settings → Privacy: tracking consent, data export, account deletion, activity log. */
const PrivacySettings: React.FC = () => {
  const [consent, setConsentState] = useState(getConsent());
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<Awaited<ReturnType<typeof privacyApi.getAuditLog>>['data'] | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [benchOptOut, setBenchOptOut] = useState<boolean | null>(null);

  useEffect(() => {
    privacyApi.getOrgPrivacy().then((r) => { if (r.data) setBenchOptOut(r.data.benchmarkOptOut); });
  }, []);

  const changeConsent = (c: 'necessary' | 'analytics') => {
    setConsent(c);
    setConsentState(c);
  };

  const doExport = async () => {
    setExporting(true);
    setError(null);
    const res = await privacyApi.exportData();
    setExporting(false);
    if (!res.data) { setError(res.error || 'Export failed'); return; }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecobserve-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doDelete = async () => {
    setDeleting(true);
    setError(null);
    const res = await privacyApi.deleteAccount(password);
    setDeleting(false);
    if (res.error) { setError(res.error); return; }
    clearSession();
    window.location.replace('/');
  };

  const loadLog = async () => {
    setLogError(null);
    const res = await privacyApi.getAuditLog();
    if (res.data) setLog(res.data);
    else setLogError(res.error === 'Subscription tier required' || res.error === 'Role required'
      ? 'The activity log is available to organisation owners and admins on Impact Leader and Enterprise plans.'
      : res.error || 'Could not load the activity log');
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="w-4 h-4 text-gray-600" />
          <h3 className="text-sm font-semibold text-gray-900">Privacy</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['necessary', 'analytics'] as const).map((c) => (
            <button
              key={c}
              onClick={() => changeConsent(c)}
              className={`px-3 py-2 rounded-lg border text-sm ${consent === c ? 'border-primary bg-primary/5' : 'border-gray-200 hover:bg-gray-50'}`}
            >
              {c === 'necessary' ? 'Necessary cookies only' : 'Allow analytics & device recognition'}
            </button>
          ))}
        </div>
      </div>

      {benchOptOut !== null && (
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" className="mt-1" checked={!benchOptOut} onChange={async (e) => {
            const r = await privacyApi.setOrgPrivacy(!e.target.checked);
            if (r.data) setBenchOptOut(r.data.benchmarkOptOut);
          }} />
          <span>Include our events in EcobServe's anonymised benchmarks (medians by event type, published only when at least 10 events contribute). Owners and admins only.</span>
        </label>
      )}

      <div className="flex flex-wrap gap-3">
        <button onClick={doExport} disabled={exporting} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-sm hover:bg-gray-50">
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Download my data
        </button>
        <button onClick={() => setDeleteOpen(true)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-sm hover:bg-red-50">
          <Trash2 className="w-4 h-4" />
          Delete my account
        </button>
      </div>

      {deleteOpen && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3">
          <p className="text-sm text-red-800">
            This permanently removes your profile, sign-in history and settings. Events and certificates stay with your
            organisation so issued certificates remain verifiable. This cannot be undone.
          </p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password (leave empty if you sign in with Google/GitHub)"
            autoComplete="current-password"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type DELETE to confirm'
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2 justify-end">
            <button onClick={() => setDeleteOpen(false)} className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm">Cancel</button>
            <button
              onClick={doDelete}
              disabled={confirmText !== 'DELETE' || deleting}
              className="px-3 py-2 rounded-lg bg-red-600 text-white text-sm disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete account'}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-gray-600" />
            <h3 className="text-sm font-semibold text-gray-900">Organisation activity log</h3>
          </div>
          <button onClick={loadLog} className="text-sm underline text-gray-700">{log ? 'Refresh' : 'Show'}</button>
        </div>
        {logError && <p className="text-sm text-gray-600">{logError}</p>}
        {log && (
          <div className="max-h-72 overflow-auto rounded-lg border border-gray-200">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 text-gray-600 sticky top-0">
                <tr><th className="text-left p-2">When</th><th className="text-left p-2">What</th><th className="text-left p-2">Who</th></tr>
              </thead>
              <tbody>
                {log.entries.length === 0 && <tr><td colSpan={3} className="p-2 text-gray-500">No activity yet.</td></tr>}
                {log.entries.map((e) => (
                  <tr key={e.id} className="border-t border-gray-100">
                    <td className="p-2 whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
                    <td className="p-2">{ACTION_LABELS[e.action] || e.action}</td>
                    <td className="p-2">{e.user_email?.endsWith('@deleted.invalid') ? 'Deleted user' : e.user_email || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrivacySettings;
