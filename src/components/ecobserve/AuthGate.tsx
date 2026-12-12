import { getPlanIcon } from '@/lib/planIcons';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Sparkles, ArrowRight, Crown, Zap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import SubscriptionBadge from './SubscriptionBadge';

interface AuthGateProps {
  children: React.ReactNode;
  feature: string;
  description?: string;
  requiredTier?: 'explorer' | 'planner' | 'impact' | 'enterprise';
}

/**
 * AuthGate wraps premium features and shows appropriate CTAs based on:
 * 1. Unauthenticated users -> Login/Register
 * 2. Authenticated but insufficient tier -> Upgrade
 * 3. Sufficient tier -> Show content
 */
const AuthGate: React.FC<AuthGateProps> = ({
  children,
  feature,
  description,
  requiredTier = 'planner' // Default to planner tier
}) => {
  const { isAuthenticated, isLoading, subscriptionTier, canAccessFeature, planEnded } = useAuth();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="py-16 px-4 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
      </div>
    );
  }

  // Check if user has access to this feature
  if (isAuthenticated && canAccessFeature(requiredTier)) {
    return <>{children}</>;
  }

  // Get tier information for display
  const tierInfo = {
    explorer: { name: 'Explorer', price: 'Free', icon: getPlanIcon('explorer'), color: 'emerald' },
    planner: { name: 'Planner', price: 'R499/mo', icon: getPlanIcon('planner'), color: 'emerald' },
    impact: { name: 'Impact Leader', price: 'R1,999/mo', icon: getPlanIcon('impact'), color: 'purple' },
    enterprise: { name: 'Enterprise', price: 'Custom', icon: getPlanIcon('enterprise'), color: 'blue' },
  };

  const requiredTierInfo = tierInfo[requiredTier as keyof typeof tierInfo] || tierInfo.planner;
  const TierIcon = requiredTierInfo.icon;

  // Show upgrade CTA for authenticated users with insufficient tier
  if (isAuthenticated) {
    return (
      <section className="py-16 px-4 bg-gradient-to-br from-purple-50 to-pink-50/30">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-3xl shadow-xl border border-purple-100 overflow-hidden">
            {/* Upgrade badge */}
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-3 flex items-center justify-center gap-2">
              <Crown className="w-5 h-5 text-white" />
              <span className="text-white font-semibold">Upgrade your plan</span>
            </div>

            <div className="p-8 md:p-12 text-center">
              {/* Current tier badge */}
              <div className="mb-4">
                <p className="text-sm text-gray-600 mb-2">Your current plan:</p>
                <SubscriptionBadge tier={subscriptionTier} size="md" />
                {planEnded && (
                  <p className="text-sm text-gray-500 mt-2">
                    Your {tierInfo[planEnded.tier]?.name || planEnded.tier} plan ended on {new Date(planEnded.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.
                  </p>
                )}
              </div>

              {/* Lock icon */}
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center">
                <TierIcon className="w-10 h-10 text-purple-600" />
              </div>

              {/* Feature name */}
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                {feature}
              </h3>

              {/* Description */}
              <p className="text-gray-600 text-lg mb-6 max-w-xl mx-auto">
                {description || `This feature is included in the ${requiredTierInfo.name} plan and above.`}
              </p>

              {/* Required tier info */}
              <div className="inline-block bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6 mb-8">
                <p className="text-sm text-gray-600 mb-2">Available on:</p>
                <div className="flex items-center gap-3">
                  <TierIcon className="w-6 h-6 text-purple-600" />
                  <div className="text-left">
                    <p className="font-bold text-xl text-gray-900">{requiredTierInfo.name}</p>
                    <p className="text-sm text-purple-600">{requiredTierInfo.price}</p>
                  </div>
                </div>
              </div>

              {/* CTA button */}
              <button
                onClick={() => navigate('/pricing')}
                className="px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-semibold hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg shadow-purple-200 flex items-center justify-center gap-2 mx-auto"
              >
                <Crown className="w-5 h-5" />
                Upgrade your plan
                <ArrowRight className="w-5 h-5" />
              </button>

              <p className="mt-6 text-sm text-gray-500">
                View all plans and features on our <button onClick={() => navigate('/pricing')} className="text-purple-600 font-medium hover:underline">pricing page</button>
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Keep discovery concise; the full feature opens after sign-in.
  return (
    <section className="eco-gate py-10 px-4">
      <div className="eco-gate-panel max-w-7xl mx-auto">
        <div className="eco-icon"><TierIcon className="w-5 h-5" aria-hidden="true" /></div>
        <div className="eco-gate-copy">
          <span className="eco-eyebrow">{requiredTierInfo.name} / {requiredTierInfo.price}</span>
          <h3 className="text-xl font-medium text-gray-900 mt-2 mb-2">{feature}</h3>
          <p className="text-gray-600 text-sm leading-relaxed max-w-2xl">{description || `Discover ${feature} with the ${requiredTierInfo.name} plan.`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => navigate('/register')} className="eco-secondary whitespace-nowrap">
            {requiredTier === 'explorer' ? 'Start free' : 'Create Free Account'}<ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button onClick={() => navigate('/login')} className="eco-guide-link whitespace-nowrap">Sign In</button>
        </div>
      </div>
    </section>
  );
};

export default AuthGate;
