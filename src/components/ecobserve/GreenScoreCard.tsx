import React, { useState, useRef } from 'react';
import { Share2, Download, Copy, Check, Leaf, Award, Twitter, Linkedin, Mail, X, ShieldCheck, Loader2 } from 'lucide-react';
import { certificatesApi } from '@/services/api';
import '@/components/journey/journey.css';
import { FootprintResult, EventInputs, getScoreTier } from '@/lib/carbonData';
import { downloadCertificatePdf, CERT_COLORS } from '@/lib/certificatePdf';
import BrandLogo, { getBrandName, getBrandNameForFile } from './BrandLogo';
import { useSettings } from '@/contexts/SettingsContext';

interface GreenScoreCardProps {
  result: FootprintResult;
  /** Used for per-attendee figures on the certificate. */
  inputs?: EventInputs;
  /** When the current calculation has been saved, a verifiable certificate can be issued for it. */
  savedEvent?: { id: string; name: string };
  onCertified?: () => void;
  onNavigate?: (section: string) => void;
}

const GreenScoreCard: React.FC<GreenScoreCardProps> = ({ result, inputs, savedEvent, onCertified, onNavigate }) => {
  const { convertValue, getUnit, maskValue } = useSettings();
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [eventName, setEventName] = useState('My Sustainable Event');
  const [organizerName, setOrganizerName] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ number: string; verifyUrl: string } | null>(null);

  const handleIssue = async () => {
    if (!savedEvent) return;
    setIssuing(true);
    setIssueError(null);
    const res = await certificatesApi.issue(savedEvent.id);
    const cert = res.data?.data?.certificate;
    if (!cert) { setIssuing(false); setIssueError(res.error || 'The certificate could not be issued. Please try again.'); return; }
    const pdf = await certificatesApi.downloadPdf(savedEvent.id);
    setIssuing(false);
    setIssued({ number: cert.certificateNumber, verifyUrl: cert.verifyUrl });
    if (pdf) {
      const url = URL.createObjectURL(pdf);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${getBrandNameForFile()}-certificate-${cert.certificateNumber}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    onCertified?.();
  };

  const tier = getScoreTier(result.greenScore);
  const tierColors: Record<string, string> = {
    Platinum: 'from-emerald-400 to-teal-300', Gold: 'from-yellow-400 to-amber-300',
    Silver: 'from-gray-300 to-gray-200', Bronze: 'from-amber-600 to-amber-500',
  };
  const scoreInfo = { label: tier.name, color: tierColors[tier.name] };

  const shareText = `${eventName} achieved a Green Score of ${maskValue(result.greenScore)}/100 on EcobServe! Carbon: ${maskValue(Math.round(convertValue(result.carbonKg, 'weight')))}${getUnit('weight')} CO₂ | Water: ${maskValue(Math.round(convertValue(result.waterLiters, 'volume')))}${getUnit('volume')} | Waste: ${maskValue(Math.round(convertValue(result.wasteKg, 'weight')))}${getUnit('weight')} #SustainableEvents #EcobServe`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    // Certificates always show real values (the on-screen privacy mask does not apply to a document).
    const attendees = inputs ? Math.max(inputs.fnb.guests || 0, inputs.transport.attendees || 0) : 0;
    const weightUnit = getUnit('weight');
    const fmt = (n: number, digits = 0) => n.toLocaleString(undefined, { maximumFractionDigits: digits });
    const carbon = convertValue(result.carbonKg, 'weight');
    const carbonValue = weightUnit === 'kg' && result.carbonKg >= 1000 ? `${fmt(result.carbonKg / 1000, 1)} t` : `${fmt(carbon)} ${weightUnit}`;
    const per = (v: number, unit: string) => (attendees > 0 ? `${fmt(v / attendees, 1)} ${unit} per attendee` : '');
    const b = result.breakdown;
    downloadCertificatePdf({
      eventName,
      organisation: organizerName.trim() || undefined,
      detailLine: attendees > 0 ? `${attendees.toLocaleString()} attendees` : undefined,
      issued: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
      score: result.greenScore,
      tier: tier.name,
      tierSummary: tier.summary,
      metrics: [
        { label: 'Carbon', value: carbonValue, sub: ['CO2e', per(carbon, weightUnit)].filter(Boolean).join(' · '), color: CERT_COLORS.olive500 },
        { label: 'Water', value: `${fmt(convertValue(result.waterLiters, 'volume'))} ${getUnit('volume')}`, sub: per(convertValue(result.waterLiters, 'volume'), getUnit('volume')), color: CERT_COLORS.teal500 },
        { label: 'Waste', value: `${fmt(convertValue(result.wasteKg, 'weight'))} ${weightUnit}`, sub: per(convertValue(result.wasteKg, 'weight'), weightUnit), color: CERT_COLORS.mustard500 },
      ],
      breakdown: [
        { label: 'Travel', share: b.transport, color: CERT_COLORS.teal500 },
        { label: 'Catering', share: b.fnb, color: CERT_COLORS.mustard500 },
        { label: 'Venue energy', share: b.venue, color: CERT_COLORS.olive500 },
        { label: 'Materials', share: b.materials, color: CERT_COLORS.teal300 },
      ],
    }, `${getBrandNameForFile()}-certificate-${eventName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event'}.pdf`);
    onCertified?.();
  };

  return (
    <section className="py-24 bg-gradient-to-b from-white to-emerald-50/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-purple-100 text-purple-700 rounded-full text-sm font-medium mb-4">
            <Award className="w-4 h-4" />
            Shareable Certificate
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            Your Green Score Card
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Showcase your commitment to sustainability. Customize and share your event's green score with stakeholders and social media.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Card preview */}
          <div className="flex justify-center">
            <div ref={cardRef} className="w-full max-w-md">
              <div className="bg-gradient-to-br from-gray-900 via-emerald-900 to-teal-900 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                {/* Background pattern */}
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400 rounded-full blur-3xl" />
                  <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-400 rounded-full blur-3xl" />
                </div>

                <div className="relative">
                  {/* Logo */}
                  <div className="flex items-center gap-2 mb-8">
                    <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-teal-400 rounded-lg flex items-center justify-center">
                      <Leaf className="w-4 h-4 text-white" />
                    </div>
                    <BrandLogo size="lg" variant="white" />
                    <div className="ml-auto">
                      <span className={`px-3 py-1 bg-gradient-to-r ${scoreInfo.color} rounded-full text-xs font-bold text-gray-900`}>
                        {scoreInfo.label}
                      </span>
                    </div>
                  </div>

                  {/* Event name */}
                  <h3 className="text-2xl font-bold text-white mb-1">{eventName || 'Your Event Name'}</h3>
                  {organizerName && <p className="text-emerald-300 text-sm mb-6">by {organizerName}</p>}
                  {!organizerName && <div className="mb-6" />}

                  {/* Score */}
                  <div className="flex items-center gap-6 mb-8">
                    <div className="relative w-28 h-28">
                      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
                        <circle
                          cx="50" cy="50" r="42" fill="none"
                          stroke="url(#scoreGradient)" strokeWidth="8"
                          strokeDasharray={`${(result.greenScore / 100) * 264} 264`}
                          strokeLinecap="round"
                        />
                        <defs>
                          <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#34d399" />
                            <stop offset="100%" stopColor="#2dd4bf" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-bold text-white">{maskValue(result.greenScore)}</span>
                        <span className="text-emerald-400 text-xs">/100</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <div className="text-emerald-400 text-xs">Carbon</div>
                        <div className="text-white font-semibold">{maskValue(Math.round(convertValue(result.carbonKg, 'weight')).toLocaleString())} {getUnit('weight')} CO₂</div>
                      </div>
                      <div>
                        <div className="text-blue-400 text-xs">Water</div>
                        <div className="text-white font-semibold">{maskValue(Math.round(convertValue(result.waterLiters, 'volume')).toLocaleString())} {getUnit('volume')}</div>
                      </div>
                      <div>
                        <div className="text-amber-400 text-xs">Waste</div>
                        <div className="text-white font-semibold">{maskValue(Math.round(convertValue(result.wasteKg, 'weight')).toLocaleString())} {getUnit('weight')}</div>
                      </div>
                    </div>
                  </div>

                  {/* Breakdown bar */}
                  <div className="mb-4">
                    <div className="text-xs text-gray-400 mb-2">Carbon Breakdown</div>
                    <div className="flex h-3 rounded-full overflow-hidden bg-gray-800">
                      {Object.entries(result.breakdown).map(([key, value], i) => {
                        const total = Object.values(result.breakdown).reduce((a, b) => a + b, 0);
                        const pct = total > 0 ? (value / total) * 100 : 25;
                        const colors = ['bg-emerald-500', 'bg-amber-500', 'bg-blue-500', 'bg-purple-500'];
                        return (
                          <div
                            key={key}
                            className={`${colors[i]} transition-all`}
                            style={{ width: `${pct}%` }}
                          />
                        );
                      })}
                    </div>
                    <div className="flex justify-between mt-1.5 text-[10px] text-gray-500">
                      <span>Venue</span>
                      <span>F&B</span>
                      <span>Transport</span>
                      <span>Materials</span>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-4 border-t border-white/10">
                    <span className="text-gray-500 text-xs">Calculated {new Date().toLocaleDateString()}</span>
                    <span className="text-gray-500 text-xs">{getBrandNameForFile()}.app</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Customization panel */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Customize Your Card</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Event Name</label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="Enter your event name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Organizer Name</label>
                  <input
                    type="text"
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="Your name or organization"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setShowShareModal(true)}
                className="flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl font-semibold hover:from-emerald-700 hover:to-teal-700 transition-all shadow-lg shadow-emerald-200"
              >
                <Share2 className="w-5 h-5" />
                Share
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center justify-center gap-2 px-6 py-4 bg-white text-gray-700 rounded-2xl font-semibold border-2 border-gray-200 hover:border-emerald-300 hover:text-emerald-700 transition-all"
              >
                <Download className="w-5 h-5" />
                {savedEvent ? 'Self-assessed PDF' : 'Certificate PDF'}
              </button>
            </div>

            {/* Verifiable certificate (saved events, Planner and above) */}
            <div className="jr-verify-box">
              {savedEvent ? (
                <>
                  <div className="jr-verify-head"><ShieldCheck size={18} aria-hidden="true" /><b>Verifiable certificate for “{savedEvent.name}”</b></div>
                  <p>EcobServe recalculates the figures from your saved inputs and gives the certificate a number anyone can check online.</p>
                  {issued ? (
                    <p className="jr-verify-done" role="status">
                      Issued <b>{issued.number}</b>. <a href={issued.verifyUrl} target="_blank" rel="noreferrer">View verification page</a>
                    </p>
                  ) : (
                    <button type="button" className="jr-btn" onClick={handleIssue} disabled={issuing}>
                      {issuing ? <><Loader2 size={16} className="jr-spin" aria-hidden="true" /> Issuing…</> : <><ShieldCheck size={16} aria-hidden="true" /> Issue verifiable certificate</>}
                    </button>
                  )}
                  {issueError && <p className="jr-error" role="alert">{issueError}</p>}
                </>
              ) : (
                <>
                  <div className="jr-verify-head"><ShieldCheck size={18} aria-hidden="true" /><b>Want a certificate anyone can verify?</b></div>
                  <p>The PDF above is self-assessed. Save this event first to get a certificate with a number that can be checked online.</p>
                  {onNavigate && <button type="button" className="jr-link" onClick={() => onNavigate('save')}>Save this event first</button>}
                </>
              )}
            </div>

            {/* Score explanation */}
            <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-200">
              <h4 className="font-semibold text-emerald-800 mb-3">About Your {scoreInfo.label} Score</h4>
              <div className="space-y-2 text-sm text-emerald-700">
                <p>Your Green Score of <strong>{maskValue(result.greenScore)}/100</strong> places your event in the <strong>{scoreInfo.label}</strong> tier.</p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  {[
                    { tier: 'Platinum', range: '90-100', color: 'bg-emerald-200' },
                    { tier: 'Gold', range: '75-89', color: 'bg-yellow-200' },
                    { tier: 'Silver', range: '60-74', color: 'bg-gray-200' },
                    { tier: 'Bronze', range: '0-59', color: 'bg-amber-200' },
                  ].map((t) => (
                    <div key={t.tier} className={`flex items-center gap-2 px-3 py-2 rounded-lg ${t.color}`}>
                      <span className="text-xs font-medium text-gray-800">{t.tier}: {t.range}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowShareModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Share Your Green Score</h3>
              <button onClick={() => setShowShareModal(false)} className="p-1 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Share text preview */}
            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-sm text-gray-700">
              {shareText}
            </div>

            {/* Copy button */}
            <button
              onClick={handleCopy}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors mb-4"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy to Clipboard'}
            </button>

            {/* Social buttons */}
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-sky-50 text-sky-600 rounded-xl text-sm font-medium hover:bg-sky-100 transition-colors"
              >
                <Twitter className="w-4 h-4" />
                Twitter
              </button>
              <button
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://${getBrandNameForFile()}.app`)}`, '_blank')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100 transition-colors"
              >
                <Linkedin className="w-4 h-4" />
                LinkedIn
              </button>
              <button
                onClick={() => window.open(`mailto:?subject=Green Score - ${eventName}&body=${encodeURIComponent(shareText)}`, '_blank')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-50 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors"
              >
                <Mail className="w-4 h-4" />
                Email
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default GreenScoreCard;
