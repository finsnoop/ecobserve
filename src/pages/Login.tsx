import AuthExperience from '@/components/experience/AuthExperience';
import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ArrowRight, ArrowUpRight, Eye, EyeOff } from 'lucide-react';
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

  return (
    <AuthExperience mode="login">
      <div className="experience-kicker">YOUR IMPACT WORKSPACE</div>
      <h1 className="eco-entry-title">Welcome back<span>.</span></h1>
      <p className="eco-entry-intro">Great events begin with a clearer picture. Let’s pick up where you left off.</p>
      <form onSubmit={handleSubmit} className="eco-entry-form">
        <div className="eco-field">
          <Label htmlFor="email">Email address</Label>
          <Input id="email" type="email" autoComplete="email" placeholder="you@organisation.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} />
        </div>
        <div className="eco-field">
          <div className="eco-field-heading"><Label htmlFor="password">Password</Label><Link to="/forgot-password">Forgot password?</Link></div>
          <div className="eco-password-field">
            <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={isLoading} />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </div>
        {formError && <p className="eco-entry-error" role="alert">{formError}</p>}
        <Button type="submit" className="eco-entry-submit" disabled={isLoading}>
          {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : <>Enter your workspace <ArrowRight size={17} /></>}
        </Button>
        <button
          type="button"
          className="eco-entry-switch"
          style={{ textDecoration: 'underline', background: 'none', border: 0, cursor: 'pointer' }}
          disabled={ssoLoading}
          onClick={async () => {
            if (!email.includes('@')) { setFormError('Enter your work email, then choose Sign in with SSO.'); return; }
            setSsoLoading(true);
            const r = await authApi.ssoStart(email);
            setSsoLoading(false);
            if (r.data?.url) window.location.assign(r.data.url);
            else setFormError(r.error || 'Single sign-on is not available for this email.');
          }}
        >
          {ssoLoading ? 'Contacting your identity provider…' : 'Sign in with SSO'}
        </button>
        <p className="eco-entry-switch">New to Ecobserve? <Link to="/register">Try your first event <ArrowUpRight size={13} /></Link></p>
      </form>
      <div className="eco-entry-note"><span>MAKE ROOM FOR POSSIBILITY</span><p>One event is all it takes to begin understanding your impact.</p></div>
    </AuthExperience>
  );
}
