import React from 'react';
import { WORKSPACE_PATHS } from "@/lib/workspaceRoutes";
import './components/experience/experience.css';
import './components/marketing/marketing.css';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { TourProvider } from "@/contexts/TourContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import { applyPageMeta } from "@/lib/page-titles";
import Index from "./pages/Index";
import Login from "./pages/Login";
import AuthCallback from "./pages/AuthCallback";
import EventMeasurement from "./pages/EventMeasurement";
import TravelSurvey from "./pages/TravelSurvey";
import SupplierDataRequest from "./pages/SupplierDataRequest";
import Clients from "./pages/Clients";
import ClientView from "./pages/ClientView";
import Iso20121 from "./pages/Iso20121";
import LiveScreen from "./pages/LiveScreen";
import ConsentBanner from "./components/privacy/ConsentBanner";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import FAQ from "./pages/FAQ";
import Pricing from "./pages/Pricing";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailed from "./pages/PaymentFailed";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Cookies from "./pages/Cookies";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Careers from "./pages/Careers";
import Press from "./pages/Press";
import Partners from "./pages/Partners";
import ApiDocs from "./pages/ApiDocs";
import Certifications from "./pages/Certifications";
import EnterpriseOnboarding from "./pages/EnterpriseOnboarding";
import FeatureRequestsBugs from "./pages/FeatureRequestsBugs";
import NotFound from "./pages/NotFound";
import Product from "./pages/site/Product";
import Solutions from "./pages/site/Solutions";
import Methodology from "./pages/site/Methodology";
import SampleCertificate from "./pages/site/SampleCertificate";
import Verify from "./pages/site/Verify";
import Benchmarks from "./pages/site/Benchmarks";
import HowItWorks from "./pages/site/HowItWorks";

const queryClient = new QueryClient();

/** Signed-in app screens use the app design system (components/app), not the legacy `.eco-site` theme. */
const AUTH_ROUTE = /^\/(login|register)\/?$/;
const APP_ROUTE = /^\/(events\/[^/]+\/measure|clients|iso20121)\/?$/;
const RouteShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();
  React.useEffect(() => { applyPageMeta(pathname); }, [pathname]);
  // Sign-in and sign-up have their own styles (components/auth) and must not inherit the legacy theme either.
  const isApp = APP_ROUTE.test(pathname) || AUTH_ROUTE.test(pathname) || (pathname === '/' && isAuthenticated);
  return <div className={isApp ? 'min-h-screen' : 'eco-site eco-route-shell min-h-screen'}>{children}</div>;
};

const App = () => (
  <ErrorBoundary>
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SettingsProvider>
            <TourProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <BrowserRouter>
                  <ConsentBanner />
                  <RouteShell>
                  <Routes>
                    <Route path="/" element={<Index />} />
                    {WORKSPACE_PATHS.map((p) => <Route key={p} path={p} element={<Index />} />)}
                    <Route path="/how-it-works" element={<HowItWorks />} />
                    <Route path="/product" element={<Product />} />
                    <Route path="/solutions" element={<Solutions />} />
                    <Route path="/methodology" element={<Methodology />} />
                    <Route path="/sample-certificate" element={<SampleCertificate />} />
                    <Route path="/benchmarks" element={<Benchmarks />} />
                    <Route path="/verify" element={<Verify />} />
                    <Route path="/verify/:number" element={<Verify />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/auth/callback" element={<AuthCallback />} />
                    <Route path="/events/:eventId/measure" element={<EventMeasurement />} />
                    <Route path="/survey/:token" element={<TravelSurvey />} />
                    <Route path="/supplier-data/:token" element={<SupplierDataRequest />} />
                    <Route path="/clients" element={<Clients />} />
                    <Route path="/client/:token" element={<ClientView />} />
                    <Route path="/iso20121" element={<Iso20121 />} />
                    <Route path="/live/:token" element={<LiveScreen />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/faq" element={<FAQ />} />
                    <Route path="/pricing" element={<Pricing />} />
                    <Route path="/payment/success" element={<PaymentSuccess />} />
                    <Route path="/payment/failed" element={<PaymentFailed />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/cookies" element={<Cookies />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    {/* No original posts yet: hidden from navigation until there are. */}
                    <Route path="/blog" element={<Navigate to="/faq" replace />} />
                    <Route path="/careers" element={<Careers />} />
                    <Route path="/press" element={<Press />} />
                    <Route path="/partners" element={<Partners />} />
                    <Route path="/api-docs" element={<ApiDocs />} />
                    <Route path="/certifications" element={<Certifications />} />
                    <Route path="/enterprise/onboarding" element={<EnterpriseOnboarding />} />
                    <Route path="/feature-requests" element={<FeatureRequestsBugs />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                  </RouteShell>
                </BrowserRouter>
              </TooltipProvider>
            </TourProvider>
          </SettingsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </ErrorBoundary>
);

export default App;
