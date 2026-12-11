import AuthLayout from '@/components/auth/AuthLayout';
import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { authApi } from '@/services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [params] = useSearchParams();
  const [formError, setFormError] = useState(params.get('error') || '');
  const [ssoLoading, setSsoLoading] = useState(false);
  // Only same-site relative paths, so the redirect parameter cannot send users elsewhere.
  const redirect = (() => { const r = params.get('redirect') || '/'; return r.startsWith('/') && !r.startsWith('//') ? r : '/'; })();
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsLoading(true);

    try {
      const result = await login(email, password);
      if (result.success) {
        toast({ title: 'Welcome back!', description: 'You have been logged in successfully.' });
        navigate(redirect);
      } else {
        setFormError(result.error || 'Please check your email and password.');
        if (/single sign-on/i.test(result.error || '')) return;
        toast({ title: 'Login failed', description: result.error || 'Invalid credentials', variant: 'destructive' });
      }
    } catch (error) {
      setFormError('Something went wrong. Please try again.');
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const startSso = async () => {
    if (!email.includes('@')) { setFormError('Enter your work email above, then choose Sign in with SSO.'); return; }
    setFormError('');
    setSsoLoading(true);
    const r = await authApi.ssoStart(email);
    setSsoLoading(false);
    if (r.data?.url) window.location.assign(r.data.url);
    else setFormError(r.error || 'Single sign-on is not available for this email.');
  };

  return (
    <AuthLayout
      title="Sign in to EcobServe"
      subtitle="Welcome back. Sign in to your organisation's workspace."
      aside={{ prompt: 'New to EcobServe?', label: 'Create an account', to: '/register' }}
      footnote={<>By signing in you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy policy</Link>.</>}
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <div className="auth-field">
          <label className="auth-label" htmlFor="email">Email address</label>
          <input className="auth-input" id="email" type="email" autoComplete="email" placeholder="you@organisation.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} />
        </div>
        <div className="auth-field">
          <div className="auth-field-head"><label className="auth-label" htmlFor="password">Password</label><Link to="/forgot-password">Forgot password?</Link></div>
          <div className="auth-password">
            <input className="auth-input" id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={isLoading} />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </div>
        {formError && <p className="auth-error" role="alert">{formError}</p>}
        <button type="submit" className="auth-btn auth-btn--primary" disabled={isLoading}>
          {isLoading ? <><Loader2 className="animate-spin" /> Signing in…</> : 'Sign in'}
        </button>
        <div className="auth-divider">or</div>
        <button type="button" className="auth-btn auth-btn--secondary" disabled={ssoLoading || isLoading} onClick={startSso}>
          {ssoLoading ? <><Loader2 className="animate-spin" /> Contacting your identity provider…</> : <><KeyRound aria-hidden="true" /> Sign in with SSO</>}
        </button>
      </form>
    </AuthLayout>
  );
}
