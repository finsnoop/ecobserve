import { getAccessToken } from '@/services/api';
import { getPlanIcon } from '@/lib/planIcons';
import React, { useState, useEffect } from 'react';
import { Check, ArrowRight, Loader2, TrendingDown, TrendingUp, ArrowUpRight, Compass } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { SiteHeader, SiteFooter } from '@/components/site/SiteChrome';
import DowngradeModal from '@/components/ecobserve/DowngradeModal';
import AllFeaturesShowcase from '@/components/features/AllFeaturesShowcase';
import { forceVersionCheck } from '@/utils/versionCheck';

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  interval: 'monthly' | 'yearly';
  features: string[];
  maxEvents: number;
  maxUsers: number;
}

const Pricing: React.FC = () => {
  const { user, subscriptionTier, isAuthenticated, refreshSubscription } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [downgradeModal, setDowngradeModal] = useState<{ isOpen: boolean; plan: Plan | null }>({
    isOpen: false,
    plan: null,
  });

  useEffect(() => {
    // Check for version updates when component mounts
    // This helps catch stale caches when navigating to pricing page
    forceVersionCheck().catch(err => {
      console.warn('Version check failed:', err);
    });

    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      // Use relative API path (works with nginx proxy in production)
      const API_URL = import.meta.env.VITE_API_URL || '/api';

      // Add timeout to prevent infinite loading
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch(`${API_URL}/payments/plans`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const data = await response.json();
      if (data.success && data.data && data.data.length > 0) {
        setPlans(data.data);
      } else {
        // Fallback to hardcoded plans if API fails
        setPlans(getFallbackPlans());
      }
    } catch (error) {
      console.error('Failed to fetch plans:', error);
      // Use fallback plans
      setPlans(getFallbackPlans());
    } finally {
      setLoading(false);
    }
  };

  const getFallbackPlans = (): Plan[] => {
    return [
      // 1. Explorer (Free) - Lead generation tier
      {
        id: '1',
        code: 'explorer',
        name: 'Explorer',
        description: 'Perfect for students and individuals testing sustainability',
        amount: 0,
        currency: 'ZAR',
        interval: 'monthly',
        maxEvents: 1,
        maxUsers: 1,
        features: [
          'Event Footprint Calculator (1 event/month)',
          'Carbon, water and waste with published emission factors',
          'Reduction levers calculated from your figures',
          'View calculation results',
        ],
      },
      // 2. Planner - Professional tier (R499/month, 6 events/year)
      {
        id: '2',
        code: 'planner',
        name: 'Planner',
        description: 'Perfect for professional event planners who need advanced sustainability tools and AI-powered recommendations',
        amount: 499,
        currency: 'ZAR',
        interval: 'monthly',
        maxEvents: 6,
        maxUsers: 3,
        features: [
          'Everything in Explorer',
          '6 event calculations per year',
          'Cost & savings at your own carbon price and tariff',
          'Save & manage events (My Events)',
          'AI-assisted recommendations (labelled as suggestions)',
          'Measured footprint certificates',
          'Detailed measurement, attendee travel survey and bid pack PDF',
          'Eventbrite and CSV import of attendee travel',
          'Tax Incentive Calculator (SA)',
          'Sustainable supplier directory',
          'Benchmark Comparison',
          'Priority email support',
        ],
      },
      // 3. Impact Leader - Corporate tier
      {
        id: '3',
        code: 'impact_leader',
        name: 'Impact Leader',
        description: 'For large agencies and corporate teams',
        amount: 1999,
        currency: 'ZAR',
        interval: 'monthly',
        maxEvents: -1,
        maxUsers: -1,
        features: [
          'Everything in Planner',
          'Impact Dashboard with visual analytics',
          'Benchmarking against EcobServe events (once 10 are measured)',
          'Portfolio sustainability tracking',
          'UN SDG alignment reporting',
          'Unlimited team members',
          'AI-assisted executive reports',
          'Client workspaces and read-only share links',
          'Reporting pack (Excel) and client report (PDF)',
          'ISO 20121 workspace and evidence pack',
          'Data export (CSV, Excel)',
          'Priority support',
          'Activity (audit) log',
        ],
      },
      // 4. Enterprise Custom - Contact sales
      {
        id: '4',
        code: 'enterprise',
        name: 'Enterprise',
        description: 'Custom solution for large organizations',
        amount: 0,
        currency: 'ZAR',
        interval: 'yearly',
        maxEvents: -1,
        maxUsers: -1,
        features: [
          'Everything in Impact Leader',
          'REST API access with API keys',
          'Dedicated onboarding & training',
          'Custom feature development',
          'Uptime SLA available by contract',
          'Quarterly business reviews',
          'Contact for pricing',
        ],
      },
    ];
  };

  const handleSelectPlan = async (planCode: string) => {
    if (!isAuthenticated) {
      navigate(planCode === 'explorer' ? '/register' : '/login?redirect=/pricing');
      return;
    }

    if (planCode === 'explorer') {
      // Free plan - no payment needed
      return;
    }

    if (planCode === 'enterprise') {
      // Contact sales
      window.location.href = 'mailto:sales@ecobserve.com?subject=Enterprise Plan Inquiry';
      return;
    }

    // Check if this is a downgrade
    const tierHierarchy: Record<string, number> = {
      explorer: 0,
      planner: 1,
      impact: 2,
      enterprise: 3,
    };

    const currentTierLevel = tierHierarchy[subscriptionTier] || 0;
    const targetTierLevel = tierHierarchy[planCode === 'impact_leader' ? 'impact' : planCode] || 0;

    if (targetTierLevel < currentTierLevel) {
      // This is a downgrade - show modal
      const plan = plans.find(p => p.code === planCode);
      if (plan) {
        setDowngradeModal({ isOpen: true, plan });
      }
      return;
    }

    setProcessingPlan(planCode);

    try {
      const token = getAccessToken();
      const API_URL = import.meta.env.VITE_API_URL || '/api';

      console.log('🔵 Initializing payment:', { planCode, email: user?.email });

      const response = await fetch(`${API_URL}/payments/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          planCode,
          email: user?.email,
        }),
      });

      console.log('🔵 Payment response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Payment initialization failed - HTTP error:', response.status, errorText);
        alert(`Failed to initialize payment (HTTP ${response.status}). Please try again or contact support.`);
        setProcessingPlan(null);
        return;
      }

      const data = await response.json();
      console.log('🔵 Payment response data:', data);

      if (!data.success) {
        console.error('❌ Payment initialization failed:', data.error);
        alert(`Failed to initialize payment: ${data.error || 'Unknown error. Please try again.'}`);
        setProcessingPlan(null);
        return;
      }

      if (!data.data || !data.data.authorizationUrl) {
        console.error('❌ No authorization URL in response:', data);
        alert('Payment gateway did not return a payment URL. Please contact support.');
        setProcessingPlan(null);
        return;
      }

      // Redirect to Paystack
      console.log('✅ Redirecting to Paystack:', data.data.authorizationUrl);
      console.log('⏳ If you are not redirected, the payment gateway may be misconfigured.');

      // Give user feedback before redirect
      setProcessingPlan(null);

      // Redirect after a brief moment
      setTimeout(() => {
        window.location.href = data.data.authorizationUrl;
      }, 500);

    } catch (error: any) {
      console.error('❌ Payment initialization error:', error);
      alert(`An error occurred: ${error.message || 'Please try again or contact support.'}`);
      setProcessingPlan(null);
    }
  };

  const handleDowngrade = async (reason: string) => {
    if (!downgradeModal.plan) return;

    // Errors propagate to the DowngradeModal, which shows them to the user.
    const token = getAccessToken();
    const API_URL = import.meta.env.VITE_API_URL || '/api';

    const response = await fetch(`${API_URL}/payments/subscription/downgrade`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        planCode: downgradeModal.plan.code,
        reason,
      }),
    });

    const data = await response.json();

    if (data.success) {
      alert(data.message || 'Your plan change is scheduled.');
      await refreshSubscription();
      setDowngradeModal({ isOpen: false, plan: null });
    } else {
      throw new Error(data.error || 'Failed to downgrade subscription');
    }
  };

  const CurrentPlanIcon = getPlanIcon(subscriptionTier);

  const isCurrentPlan = (code: string) => {
    if (code === 'explorer' && subscriptionTier === 'explorer') return true;
    if (code.includes('planner') && subscriptionTier === 'planner') return true;
    if (code.includes('impact') && subscriptionTier === 'impact') return true;
    if (code === 'enterprise' && subscriptionTier === 'enterprise') return true;
    return false;
  };

  // Show all plans (no filtering needed since we don't have monthly/yearly variants)
  const filteredPlans = plans;

  if (loading) {
    return (
      <div className="mk-content-page eco-pricing min-h-screen bg-gradient-to-br from-emerald-50 via-white to-blue-50">
        <SiteHeader />
        <div className="min-h-screen flex flex-col items-center justify-center">
          <Loader2 className="w-12 h-12 animate-spin text-emerald-500 mb-4" />
          <p className="text-gray-600 text-lg">Loading pricing plans...</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="mk-content-page eco-pricing min-h-screen bg-gradient-to-br from-emerald-50 via-white to-blue-50">
      <SiteHeader />
      
      <div className="eco-pricing-main pt-24 pb-20 px-4">
        <div className="max-w-7xl mx-auto">
          <header className="eco-pricing-heading">
            <div><div className="experience-kicker"><span /> ROOM TO GROW</div><h1>Your next level<br />of <em>impact.</em></h1></div>
            <div className="eco-pricing-intro"><p>Start with one event. Build the confidence to do more. Choose the tools that move your organisation forward.</p><div><Compass size={16} /><span>Discover. Measure. Evolve.</span></div></div>
          </header>
          <div className="eco-pricing-guidance"><span>YOUR JOURNEY, AT YOUR PACE</span><p>A one-event demo to begin. More possibilities as you grow.</p></div>

          {/* Current Subscription Banner */}
          {isAuthenticated && (
            <div className="mb-8 max-w-2xl mx-auto">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium opacity-90 mb-1">Your Current Plan</p>
                    <div className="flex items-center gap-3">
                      <h3 className="text-2xl font-bold">
                        {subscriptionTier === 'explorer' && 'Explorer'}
                        {subscriptionTier === 'planner' && 'Planner'}
                        {subscriptionTier === 'impact' && 'Impact Leader'}
                        {subscriptionTier === 'enterprise' && 'Enterprise'}
                      </h3>
                      <CurrentPlanIcon className="w-6 h-6" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                  </div>
                  {subscriptionTier !== 'enterprise' && (
                    <button
                      onClick={() => {
                        const nextTier = subscriptionTier === 'explorer' ? 'planner' : 'impact_leader';
                        const element = document.getElementById(`plan-${nextTier}`);
                        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="px-4 py-2 bg-white text-emerald-600 rounded-lg font-semibold hover:bg-gray-50 transition-all flex items-center gap-2"
                    >
                      <TrendingUp className="w-4 h-4" />
                      Upgrade
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Pricing Cards */}
          <div className="eco-plan-grid grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredPlans.map((plan) => {
              const Icon = getPlanIcon(plan.code);
              const isPopular = plan.code.includes('planner');
              const isCurrent = isAuthenticated && isCurrentPlan(plan.code);
              const isProcessing = processingPlan === plan.code;

              return (
                <div
                  key={plan.id}
                  id={`plan-${plan.code}`}
                  className={`eco-plan-card relative bg-white rounded-2xl shadow-lg border-2 transition-all hover:shadow-2xl ${
                    isPopular ? 'border-emerald-500 scale-105' : 'border-gray-200'
                  }`}
                >
                  {isPopular && (
                    <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                      <span className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-4 py-1 rounded-full text-sm font-semibold">
                        Recommended
                      </span>
                    </div>
                  )}

                  {isCurrent && (
                    <div className="absolute -top-4 right-4">
                      <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
                        Current Plan
                      </span>
                    </div>
                  )}

                  <div className="p-6">
                    {/* Icon */}
                    <div className="eco-plan-icon mb-4">
                      <Icon className="w-6 h-6" strokeWidth={1.5} aria-hidden="true" />
                    </div>

                    {/* Plan Name */}
                    <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                    <p className="text-gray-600 text-sm mb-4">{{
                      explorer: 'Discover your event’s footprint with a one-event demo.',
                      planner: 'Plan with more confidence, from cost insights to recommendations and reporting.',
                      impact_leader: 'Bring your team, portfolio and impact reporting into one view.',
                      enterprise: 'An impact platform shaped around your organisation.',
                    }[plan.code] || plan.description}</p>

                    {/* Price */}
                    <div className="mb-6">
                      {plan.code === 'enterprise' ? (
                        <>
                          <div className="text-4xl font-bold">Custom</div>
                          <div className="text-gray-500 text-sm">Contact us for pricing</div>
                        </>
                      ) : plan.amount === 0 ? (
                        <div className="text-4xl font-bold">Free</div>
                      ) : (
                        <>
                          <div className="text-4xl font-bold">
                            R{plan.amount.toLocaleString()}
                          </div>
                          <div className="text-gray-500 text-sm">
                            per {plan.interval === 'yearly' ? 'year' : 'month'}
                          </div>
                          {plan.interval === 'yearly' && (
                            <div className="text-emerald-600 text-xs font-semibold mt-1">
                              Save R{plan.code.includes('planner') ? '1,000' : '4,000'} annually
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* CTA Button */}
                    <button
                      onClick={() => handleSelectPlan(plan.code)}
                      disabled={isCurrent || isProcessing}
                      className={`w-full py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${
                        isCurrent
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : isPopular
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:shadow-lg'
                          : 'bg-gray-900 text-white hover:bg-gray-800'
                      }`}
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Processing...
                        </>
                      ) : isCurrent ? (
                        'Current Plan'
                      ) : plan.code === 'enterprise' ? (
                        <>
                          Contact Sales
                          <ArrowRight className="w-4 h-4" />
                        </>
                      ) : (() => {
                          const tierHierarchy: Record<string, number> = {
                            explorer: 0,
                            planner: 1,
                            impact: 2,
                            enterprise: 3,
                          };
                          const currentTierLevel = tierHierarchy[subscriptionTier] || 0;
                          const targetTierLevel = tierHierarchy[plan.code === 'impact_leader' ? 'impact' : plan.code] || 0;
                          const isDowngrade = targetTierLevel < currentTierLevel;

                          return isDowngrade ? (
                            <>
                              <TrendingDown className="w-4 h-4" />
                              Downgrade
                            </>
                          ) : (
                            <>
                              {plan.amount === 0 ? 'Try your first event' : isAuthenticated ? 'Upgrade Now' : `Choose ${plan.name}`}
                              <ArrowRight className="w-4 h-4" />
                            </>
                          );
                        })()
                      }
                    </button>

                    {/* Features */}
                    <div className="mt-6 space-y-3">
                      {plan.features.slice(0, 6).map((feature, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <Check className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span className="text-sm text-gray-700">{feature}</span>
                        </div>
                      ))}
                      {plan.features.length > 6 && (
                        <div className="text-sm text-gray-500 italic">
                          +{plan.features.length - 6} more features
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="eco-pricing-help"><span>A bigger vision for your events?</span><a href="mailto:sales@ecobserve.com?subject=Enterprise Plan Inquiry">Let’s talk Enterprise <ArrowUpRight size={15} /></a></div>
        </div>
      </div>

      {/* All Features Showcase */}
      <AllFeaturesShowcase />

      {/* FAQ Section */}
      <div className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Frequently Asked Questions</h2>
          <p className="text-gray-600 mb-8">
            Have questions? Check out our{' '}
            <a href="/faq" className="text-emerald-600 hover:underline">
              comprehensive FAQ page
            </a>
            {' '}or contact us at{' '}
            <a href="mailto:support@ecobserve.com" className="text-emerald-600 hover:underline">
              support@ecobserve.com
            </a>
          </p>
        </div>
      </div>

      <SiteFooter />

      {/* Downgrade Modal */}
      {downgradeModal.plan && (
        <DowngradeModal
          isOpen={downgradeModal.isOpen}
          onClose={() => setDowngradeModal({ isOpen: false, plan: null })}
          currentTier={subscriptionTier}
          targetPlan={downgradeModal.plan}
          onConfirm={handleDowngrade}
        />
      )}
    </div>
  );
};

export default Pricing;

