import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, X, User, FolderOpen, DollarSign, LogOut, LayoutDashboard, Sparkles, Award, Calculator, HelpCircle, RotateCcw, Settings as SettingsIcon, CreditCard, Crown, ChevronDown, TrendingUp, Info, Building2, MessageSquarePlus, Code } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTour } from '@/contexts/TourContext';
import BrandLogo from './BrandLogo';
import Settings from './Settings';
import SubscriptionBadge from './SubscriptionBadge';

// Navbar v1.5 - Enterprise Features & Upgrade Menu (Build: 2026-03-28 15:15 UTC)

interface NavbarProps {
  onNavigate: (section: string) => void;
  activeSection?: string;
}

const Navbar: React.FC<NavbarProps> = ({ onNavigate, activeSection }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCalculatorsDropdown, setShowCalculatorsDropdown] = useState(false);
  const [showResultsDropdown, setShowResultsDropdown] = useState(false);
  const [showInfoDropdown, setShowInfoDropdown] = useState(false);
  const [showUpgradeDropdown, setShowUpgradeDropdown] = useState(false);
  const [showEnterpriseDropdown, setShowEnterpriseDropdown] = useState(false);
  const { user, isAuthenticated, logout, isLoading, subscriptionTier } = useAuth();
  const { restartTour, hasCompletedTour } = useTour();
  const navigate = useNavigate();

  // Grouped navigation items with tier requirements
  const calculatorLinks = [
    { id: 'calculator', label: 'Event Footprint', icon: Calculator, requiredTier: 'explorer' as const },
    { id: 'costsavings', label: 'Cost & Savings', icon: DollarSign, requiredTier: 'planner' as const },
  ];

  const resultsLinks = [
    { id: 'dashboard', label: 'Impact Dashboard', icon: LayoutDashboard, requiredTier: 'impact' as const },
    { id: 'alternatives', label: 'Recommendations', icon: Sparkles, requiredTier: 'planner' as const },
  ];

  const infoLinks = [
    { id: 'portfolio', label: 'Success Stories', icon: Award },
    { id: 'faq', label: 'FAQs', icon: HelpCircle, isRoute: true },
  ];

  // Upgrade menu items
  const upgradeLinks = [
    { id: 'current-plan', label: 'Current Plan', icon: CreditCard, action: 'showBadge' },
    { id: 'pricing', label: 'View Pricing', icon: Crown, isRoute: true },
    { id: 'restart-tour', label: 'Restart Tour', icon: RotateCcw, action: 'restartTour' },
  ];

  // Enterprise features menu items
  const enterpriseLinks = [
    { id: 'enterprise-onboarding', label: 'Enterprise Onboarding', icon: Building2, isRoute: true, requiredTier: 'enterprise' as const },
    { id: 'feature-requests', label: 'Feature Requests & Bugs', icon: MessageSquarePlus, isRoute: true },
    { id: 'api-docs', label: 'API Documentation', icon: Code, isRoute: true, requiredTier: 'enterprise' as const },
  ];

  // Standalone links
  const standaloneLinks = [
    { id: 'hero', label: 'Home', icon: null },
    { id: 'myevents', label: 'My Events', icon: FolderOpen, requiredTier: 'planner' as const },
  ];

  // Helper to check if user can access a feature
  const canAccessLink = (requiredTier?: 'explorer' | 'planner' | 'impact' | 'enterprise') => {
    if (!requiredTier) return true;
    const tierHierarchy = { explorer: 0, planner: 1, impact: 2, enterprise: 3 };
    const currentLevel = tierHierarchy[subscriptionTier] || 0;
    const requiredLevel = tierHierarchy[requiredTier] || 0;
    return currentLevel >= requiredLevel;
  };

  // Helper to get tier badge color
  const getTierBadgeColor = (tier: 'explorer' | 'planner' | 'impact' | 'enterprise') => {
    const colors = {
      explorer: 'bg-gray-100 text-gray-600',
      planner: 'bg-emerald-100 text-emerald-700',
      impact: 'bg-purple-100 text-purple-700',
      enterprise: 'bg-blue-100 text-blue-700',
    };
    return colors[tier];
  };

  const getTierLabel = (tier: 'explorer' | 'planner' | 'impact' | 'enterprise') => {
    const labels = {
      explorer: 'Free',
      planner: 'Planner',
      impact: 'Impact',
      enterprise: 'Enterprise',
    };
    return labels[tier];
  };

  const handleLogout = async () => {
    await logout();
    setShowUserMenu(false);
    navigate('/');
  };

  return (
    <>
      <nav className="eco-nav fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <button
              onClick={() => onNavigate('hero')}
              className="flex items-center gap-2 group"
              data-tour="navbar-logo"
            >
              <BrandLogo size="md" variant="white" showMark />
            </button>

            {/* Desktop links */}
            <div className="hidden lg:flex items-center gap-0.5 xl:gap-1">
              {/* Home link */}
              <button
                onClick={() => onNavigate('hero')}
                className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                  activeSection === 'hero'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                }`}
              >
                {isAuthenticated ? 'Workspace' : 'Home'}
              </button>

              {/* Calculators Dropdown - only show when authenticated */}
              {isAuthenticated && (
                <div
                  className="relative group"
                  onMouseEnter={() => setShowCalculatorsDropdown(true)}
                  onMouseLeave={() => setShowCalculatorsDropdown(false)}
                >
                  <button
                    onClick={() => setShowCalculatorsDropdown(!showCalculatorsDropdown)}
                    className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                      calculatorLinks.some(link => link.id === activeSection) || showCalculatorsDropdown
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                    }`}
                  >
                    <Calculator className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                    Calculators
                    <ChevronDown className={`w-3 h-3 transition-transform ${showCalculatorsDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showCalculatorsDropdown && (
                    <div className="absolute top-full left-0 pt-2 w-56 z-50">
                      <div className="bg-white rounded-lg shadow-xl border border-gray-100 py-2">
                        {calculatorLinks.map((link) => {
                          const Icon = link.icon;
                          const hasAccess = canAccessLink(link.requiredTier);
                          return (
                            <button
                              key={link.id}
                              onClick={() => {
                                if (hasAccess) {
                                  onNavigate(link.id);
                                  setShowCalculatorsDropdown(false);
                                } else {
                                  navigate('/pricing');
                                  setShowCalculatorsDropdown(false);
                                }
                              }}
                              data-tour={`nav-${link.id}`}
                              className={`w-full text-left px-4 py-2 text-sm transition-all flex items-center justify-between gap-2 ${
                                activeSection === link.id
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : hasAccess
                                    ? 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                                    : 'text-gray-400 hover:bg-purple-50'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                                {link.label}
                              </div>
                              {link.requiredTier && (
                                <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                                  {getTierLabel(link.requiredTier)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Results Dropdown - only show when authenticated */}
              {isAuthenticated && (
                <div
                  className="relative group"
                  onMouseEnter={() => setShowResultsDropdown(true)}
                  onMouseLeave={() => setShowResultsDropdown(false)}
                >
                  <button
                    onClick={() => setShowResultsDropdown(!showResultsDropdown)}
                    className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                      resultsLinks.some(link => link.id === activeSection) || showResultsDropdown
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                    }`}
                  >
                    <TrendingUp className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                    <span>Results</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showResultsDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showResultsDropdown && (
                    <div className="absolute top-full left-0 pt-2 w-56 z-50">
                      <div className="bg-white rounded-lg shadow-xl border border-gray-100 py-2">
                        {resultsLinks.map((link) => {
                          const Icon = link.icon;
                          const hasAccess = canAccessLink(link.requiredTier);
                          return (
                            <button
                              key={link.id}
                              onClick={() => {
                                if (hasAccess) {
                                  onNavigate(link.id);
                                  setShowResultsDropdown(false);
                                } else {
                                  navigate('/pricing');
                                  setShowResultsDropdown(false);
                                }
                              }}
                              data-tour={`nav-${link.id}`}
                              className={`w-full text-left px-4 py-2 text-sm transition-all flex items-center justify-between gap-2 ${
                                activeSection === link.id
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : hasAccess
                                    ? 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                                    : 'text-gray-400 hover:bg-purple-50'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                                {link.label}
                              </div>
                              {link.requiredTier && (
                                <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                                  {getTierLabel(link.requiredTier)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* My Events - only show when authenticated */}
              {isAuthenticated && (
                <div className="relative group">
                  <button
                    onClick={() => {
                      const hasAccess = canAccessLink('planner');
                      if (hasAccess) {
                        onNavigate('myevents');
                      } else {
                        navigate('/pricing');
                      }
                    }}
                    data-tour="nav-myevents"
                    className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                      activeSection === 'myevents'
                        ? 'bg-emerald-50 text-emerald-700'
                        : canAccessLink('planner')
                          ? 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                          : 'text-gray-400 hover:bg-purple-50'
                    }`}
                  >
                    <FolderOpen className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                    My Events
                    {!canAccessLink('planner') && (
                      <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        Planner
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Information Dropdown */}
              <div
                className="relative group"
                onMouseEnter={() => setShowInfoDropdown(true)}
                onMouseLeave={() => setShowInfoDropdown(false)}
              >
                <button
                  onClick={() => setShowInfoDropdown(!showInfoDropdown)}
                  className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                    infoLinks.some(link => link.id === activeSection) || showInfoDropdown
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                  }`}
                >
                  <Info className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                  Information
                  <ChevronDown className={`w-3 h-3 transition-transform ${showInfoDropdown ? 'rotate-180' : ''}`} />
                </button>
                {showInfoDropdown && (
                  <div className="absolute top-full left-0 pt-2 w-48 z-50">
                    <div className="bg-white rounded-lg shadow-xl border border-gray-100 py-2">
                      {infoLinks.map((link) => {
                        const Icon = link.icon;
                        return (
                          <button
                            key={link.id}
                            data-tour={link.id === 'faq' ? 'faq' : undefined}
                            onClick={() => {
                              if (link.isRoute) {
                                navigate(`/${link.id}`);
                              } else {
                                onNavigate(link.id);
                              }
                              setShowInfoDropdown(false);
                            }}
                            className={`w-full text-left px-4 py-2 text-sm transition-all flex items-center gap-2 ${
                              activeSection === link.id
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                          >
                            {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                            {link.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Upgrade Dropdown - only show when authenticated */}
              {isAuthenticated && (
                <div
                  className="relative group"
                  onMouseEnter={() => setShowUpgradeDropdown(true)}
                  onMouseLeave={() => setShowUpgradeDropdown(false)}
                >
                  <button
                    onClick={() => setShowUpgradeDropdown(!showUpgradeDropdown)}
                    className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                      showUpgradeDropdown
                        ? 'bg-purple-50 text-purple-700'
                        : 'text-purple-600 hover:text-purple-700 hover:bg-purple-50/50'
                    }`}
                  >
                    <Crown className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                    <span>Upgrade</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showUpgradeDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showUpgradeDropdown && (
                    <div className="absolute top-full left-0 pt-2 w-56 z-50">
                      <div className="bg-white rounded-lg shadow-xl border border-gray-100 py-2">
                        {/* Current Plan Badge */}
                        <div className="px-4 py-2 border-b border-gray-100">
                          <p className="text-xs font-medium text-gray-500 mb-1.5">Current Plan</p>
                          <SubscriptionBadge tier={subscriptionTier} size="sm" />
                        </div>

                        {/* Pricing */}
                        <button
                          onClick={() => {
                            navigate('/pricing');
                            setShowUpgradeDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm transition-all flex items-center gap-2 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <CreditCard className="w-4 h-4 flex-shrink-0" />
                          View Pricing
                        </button>

                        {/* Restart Tour */}
                        <button
                          onClick={() => {
                            restartTour();
                            setShowUpgradeDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm transition-all flex items-center gap-2 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <RotateCcw className="w-4 h-4 flex-shrink-0" />
                          Restart Tour
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Enterprise Features Dropdown - only show when authenticated */}
              {isAuthenticated && (
                <div
                  className="relative group"
                  onMouseEnter={() => setShowEnterpriseDropdown(true)}
                  onMouseLeave={() => setShowEnterpriseDropdown(false)}
                >
                  <button
                    onClick={() => setShowEnterpriseDropdown(!showEnterpriseDropdown)}
                    className={`px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
                      showEnterpriseDropdown
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50'
                    }`}
                  >
                    <Building2 className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                    <span>Enterprise</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showEnterpriseDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showEnterpriseDropdown && (
                    <div className="absolute top-full left-0 pt-2 w-64 z-50">
                      <div className="bg-white rounded-lg shadow-xl border border-gray-100 py-2">
                        {enterpriseLinks.map((link) => {
                          const Icon = link.icon;
                          const hasAccess = canAccessLink(link.requiredTier);
                          return (
                            <button
                              key={link.id}
                              onClick={() => {
                                if (hasAccess || !link.requiredTier) {
                                  if (link.isRoute) {
                                    navigate(`/${link.id}`);
                                  } else {
                                    onNavigate(link.id);
                                  }
                                } else {
                                  navigate('/pricing');
                                }
                                setShowEnterpriseDropdown(false);
                              }}
                              className={`w-full text-left px-4 py-2 text-sm transition-all flex items-center justify-between gap-2 ${
                                hasAccess || !link.requiredTier
                                  ? 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                                  : 'text-gray-400 hover:bg-purple-50'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
                                {link.label}
                              </div>
                              {link.requiredTier && (
                                <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                                  {getTierLabel(link.requiredTier)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Pricing link for non-authenticated users */}
              {!isAuthenticated && (
                <button
                  onClick={() => navigate('/pricing')}
                  className="px-2 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap text-gray-600 hover:text-emerald-700 hover:bg-emerald-50/50"
                >
                  <CreditCard className="w-3 xl:w-3.5 h-3 xl:h-3.5 flex-shrink-0" />
                  Pricing
                </button>
              )}
            </div>

            {/* Right side - Auth */}
            <div className="flex items-center gap-2 sm:gap-3">
              {isLoading ? (
                <div className="w-8 h-8 rounded-full bg-gray-200 animate-pulse" />
              ) : isAuthenticated && user ? (
                <>
                  <div className="relative">
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-emerald-50 transition-all"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center text-white font-semibold">
                      {user.email?.charAt(0).toUpperCase()}
                    </div>
                    <span className="max-w-[120px] truncate">{user.firstName || user.email?.split('@')[0]}</span>
                  </button>

                  {showUserMenu && (
                    <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-medium text-gray-900 truncate">{user.email}</p>
                        <div className="mt-2">
                          <SubscriptionBadge tier={subscriptionTier} size="sm" />
                        </div>
                      </div>
                      <button
                        onClick={() => { navigate('/pricing'); setShowUserMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-emerald-50 flex items-center gap-2"
                      >
                        <CreditCard className="w-4 h-4" />
                        Manage Subscription
                      </button>
                      <button
                        onClick={() => { setShowSettings(true); setShowUserMenu(false); }}
                        className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-emerald-50 flex items-center gap-2"
                      >
                        <SettingsIcon className="w-4 h-4" />
                        Settings
                      </button>
                      <button
                        onClick={handleLogout}
                        className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  )}
                  </div>
                </>
              ) : (
                <div className="hidden sm:flex items-center gap-3">
                <button
                  onClick={() => navigate('/register')}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm font-semibold hover:from-emerald-700 hover:to-teal-700 transition-all shadow-md shadow-emerald-200 whitespace-nowrap"
                >
                  Start Free Demo
                </button>
                <button
                  onClick={() => navigate('/login')}
                  className="flex items-center gap-2 px-4 py-2 text-emerald-700 rounded-xl text-sm font-semibold hover:bg-emerald-50 transition-all whitespace-nowrap"
                >
                  <User className="w-4 h-4" />
                  Sign In
                </button>
                </div>
              )}
              <button
                aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-emerald-50"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="lg:hidden bg-white border-t border-emerald-100 shadow-lg">
            <div className="px-4 py-3 space-y-1">
              {/* Home link */}
              <button
                onClick={() => { onNavigate('hero'); setMobileOpen(false); }}
                className={`block w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  activeSection === 'hero'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-gray-600 hover:bg-emerald-50'
                }`}
              >
                {isAuthenticated ? 'Workspace' : 'Home'}
              </button>

              {/* Calculators Section - only show when authenticated */}
              {isAuthenticated && (
                <>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Calculators
                  </div>
                  {calculatorLinks.map((link) => {
                    const Icon = link.icon;
                    const hasAccess = canAccessLink(link.requiredTier);
                    return (
                      <button
                        key={link.id}
                        onClick={() => {
                          if (hasAccess) {
                            onNavigate(link.id);
                            setMobileOpen(false);
                          } else {
                            navigate('/pricing');
                            setMobileOpen(false);
                          }
                        }}
                        className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between ${
                          activeSection === link.id
                            ? 'bg-emerald-50 text-emerald-700'
                            : hasAccess
                              ? 'text-gray-600 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-purple-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {Icon && <Icon className="w-4 h-4" />}
                          {link.label}
                        </div>
                        {link.requiredTier && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                            {getTierLabel(link.requiredTier)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </>
              )}

              {/* Results Section - only show when authenticated */}
              {isAuthenticated && (
                <>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mt-2">
                    Results
                  </div>
                  {resultsLinks.map((link) => {
                    const Icon = link.icon;
                    const hasAccess = canAccessLink(link.requiredTier);
                    return (
                      <button
                        key={link.id}
                        onClick={() => {
                          if (hasAccess) {
                            onNavigate(link.id);
                            setMobileOpen(false);
                          } else {
                            navigate('/pricing');
                            setMobileOpen(false);
                          }
                        }}
                        className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between ${
                          activeSection === link.id
                            ? 'bg-emerald-50 text-emerald-700'
                            : hasAccess
                              ? 'text-gray-600 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-purple-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {Icon && <Icon className="w-4 h-4" />}
                          {link.label}
                        </div>
                        {link.requiredTier && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                            {getTierLabel(link.requiredTier)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </>
              )}

              {/* My Events - only show when authenticated */}
              {isAuthenticated && (
                <button
                  onClick={() => {
                    const hasAccess = canAccessLink('planner');
                    if (hasAccess) {
                      onNavigate('myevents');
                      setMobileOpen(false);
                    } else {
                      navigate('/pricing');
                      setMobileOpen(false);
                    }
                  }}
                  className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between ${
                    activeSection === 'myevents'
                      ? 'bg-emerald-50 text-emerald-700'
                      : canAccessLink('planner')
                        ? 'text-gray-600 hover:bg-emerald-50'
                        : 'text-gray-400 hover:bg-purple-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4" />
                    My Events
                  </div>
                  {!canAccessLink('planner') && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      Planner
                    </span>
                  )}
                </button>
              )}

              {/* Information Section */}
              <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mt-2">
                Information
              </div>
              {infoLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.id}
                    onClick={() => {
                      if (link.isRoute) {
                        navigate(`/${link.id}`);
                      } else {
                        onNavigate(link.id);
                      }
                      setMobileOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                      activeSection === link.id
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-gray-600 hover:bg-emerald-50'
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4" />}
                    {link.label}
                  </button>
                );
              })}

              {/* Upgrade Section - only show when authenticated */}
              {isAuthenticated && (
                <>
                  <div className="px-4 py-2 text-xs font-semibold text-purple-600 uppercase tracking-wider mt-2">
                    <Crown className="w-3 h-3 inline-block mr-1" />
                    Upgrade
                  </div>

                  {/* Current Plan */}
                  <div className="px-4 py-2.5 rounded-lg">
                    <p className="text-xs font-medium text-gray-500 mb-1.5">Current Plan</p>
                    <SubscriptionBadge tier={subscriptionTier} size="sm" />
                  </div>

                  {/* Pricing */}
                  <button
                    onClick={() => { navigate('/pricing'); setMobileOpen(false); }}
                    className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 text-gray-600 hover:bg-emerald-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    View Pricing
                  </button>

                  {/* Restart Tour */}
                  <button
                    onClick={() => { restartTour(); setMobileOpen(false); }}
                    className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 text-gray-600 hover:bg-emerald-50"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Restart Tour
                  </button>
                </>
              )}

              {/* Enterprise Features Section - only show when authenticated */}
              {isAuthenticated && (
                <>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mt-2">
                    <Building2 className="w-3 h-3 inline-block mr-1" />
                    Enterprise Features
                  </div>
                  {enterpriseLinks.map((link) => {
                    const Icon = link.icon;
                    const hasAccess = canAccessLink(link.requiredTier);
                    return (
                      <button
                        key={link.id}
                        onClick={() => {
                          if (hasAccess || !link.requiredTier) {
                            if (link.isRoute) {
                              navigate(`/${link.id}`);
                            } else {
                              onNavigate(link.id);
                            }
                            setMobileOpen(false);
                          } else {
                            navigate('/pricing');
                            setMobileOpen(false);
                          }
                        }}
                        className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between ${
                          hasAccess || !link.requiredTier
                            ? 'text-gray-600 hover:bg-emerald-50'
                            : 'text-gray-400 hover:bg-purple-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {Icon && <Icon className="w-4 h-4" />}
                          {link.label}
                        </div>
                        {link.requiredTier && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${getTierBadgeColor(link.requiredTier)}`}>
                            {getTierLabel(link.requiredTier)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </>
              )}

              {/* Pricing link for non-authenticated users */}
              {!isAuthenticated && (
                <button
                  onClick={() => { navigate('/pricing'); setMobileOpen(false); }}
                  className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 text-gray-600 hover:bg-emerald-50"
                >
                  <CreditCard className="w-4 h-4" />
                  Pricing
                </button>
              )}

              {/* Auth button */}
              {isAuthenticated && user ? (
                <div className="pt-2 border-t border-gray-100 mt-2">
                  <div className="px-4 py-2 flex items-center gap-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center text-white font-semibold text-sm">
                      {user.email?.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">{user.email}</p>
                      <div className="mt-1">
                        <SubscriptionBadge tier={subscriptionTier} size="sm" />
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => { setShowSettings(true); setMobileOpen(false); }}
                    className="w-full mt-2 px-4 py-2.5 text-gray-700 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-emerald-50"
                  >
                    <SettingsIcon className="w-4 h-4" />
                    Settings
                  </button>
                  <button
                    onClick={() => { handleLogout(); setMobileOpen(false); }}
                    className="w-full mt-2 px-4 py-2.5 text-red-600 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={() => { navigate('/register'); setMobileOpen(false); }}
                  className="flex-1 px-3 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm font-semibold"
                >
                  Start Free Demo
                </button>
                <button
                  onClick={() => { navigate('/login'); setMobileOpen(false); }}
                  className="flex-1 px-3 py-2.5 text-emerald-700 rounded-xl text-sm font-semibold hover:bg-emerald-50"
                >
                  Sign In
                </button>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Click outside to close user menu */}
      {showUserMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowUserMenu(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm"
            onClick={() => setShowSettings(false)}
          />
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 pointer-events-none">
            <div className="pointer-events-auto">
              <Settings onClose={() => setShowSettings(false)} />
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default Navbar;
