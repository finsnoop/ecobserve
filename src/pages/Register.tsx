import AuthLayout from '@/components/auth/AuthLayout';
import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Register() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState(1);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    document.getElementById('auth-heading')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (step === 1) {
      setStep(2);
      return;
    }
    
    if (password !== confirmPassword) {
      setFormError('Your passwords don’t match. Please check and try again.');
      toast({ title: 'Error', description: 'Passwords do not match', variant: 'destructive' });
      return;
    }

    if (password.length < 8) {
      setFormError('Use at least 8 characters for your password.');
      toast({ title: 'Error', description: 'Password must be at least 8 characters', variant: 'destructive' });
      return;
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setFormError('Include an uppercase letter, a lowercase letter and a number in your password.');
      return;
    }

    setIsLoading(true);

    try {
      const result = await register(email, password, firstName.trim() || undefined, lastName.trim() || undefined, organizationName.trim() || undefined);
      if (result.success) {
        toast({ title: 'Welcome!', description: 'Your account has been created successfully.' });
        navigate('/');
      } else {
        setFormError(result.error || 'We couldn’t create your workspace. Please try again.');
        toast({ title: 'Registration failed', description: result.error || 'Could not create account', variant: 'destructive' });
      }
    } catch (error) {
      setFormError('Something went wrong. Please try again.');
      toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title={step === 1 ? 'Create your account' : 'Set your password'}
      subtitle={step === 1 ? 'Measure your first event free. No card needed.' : `Almost done. This is the password for ${email}.`}
      aside={{ prompt: 'Already have an account?', label: 'Sign in', to: '/login' }}
      footnote={<>By creating an account you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy policy</Link>.</>}
    >
      <div className="auth-steps" aria-hidden="true"><span data-on="true" /><span data-on={step === 2} /></div>
      <p className="auth-step-label">Step {step} of 2 · {step === 1 ? 'About you' : 'Your password'}</p>
      {step === 1 && (
        <ul className="auth-perks">
          <li><Check aria-hidden="true" />Footprint estimate for your first event</li>
          <li><Check aria-hidden="true" />Recommendations ranked by impact</li>
          <li><Check aria-hidden="true" />Upgrade only when you need reports for clients</li>
        </ul>
      )}
      <form onSubmit={handleSubmit} className="auth-form">
        {step === 1 ? (
          <>
            <div className="auth-row">
              <div className="auth-field"><label className="auth-label" htmlFor="firstName">First name</label><input className="auth-input" id="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={isLoading} /></div>
              <div className="auth-field"><label className="auth-label" htmlFor="lastName">Last name</label><input className="auth-input" id="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={isLoading} /></div>
            </div>
            <div className="auth-field"><label className="auth-label" htmlFor="email">Work email</label><input className="auth-input" id="email" type="email" autoComplete="email" placeholder="you@organisation.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} /></div>
            <div className="auth-field"><label className="auth-label" htmlFor="organization">Organisation <small>Optional</small></label><input className="auth-input" id="organization" autoComplete="organization" placeholder="Your company or agency" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} disabled={isLoading} /></div>
          </>
        ) : (
          <>
            <div className="auth-field">
              <label className="auth-label" htmlFor="password">Password</label>
              <div className="auth-password">
                <input className="auth-input" id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} aria-describedby="password-guidance" disabled={isLoading} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <p className="auth-hint" id="password-guidance">At least 8 characters, with an uppercase letter, a lowercase letter and a number.</p>
            </div>
            <div className="auth-field"><label className="auth-label" htmlFor="confirmPassword">Confirm password</label><input className="auth-input" id="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} disabled={isLoading} /></div>
          </>
        )}
        {formError && <p className="auth-error" role="alert">{formError}</p>}
        <button type="submit" className="auth-btn auth-btn--primary" disabled={isLoading}>
          {isLoading ? <><Loader2 className="animate-spin" /> Creating your account…</> : step === 1 ? 'Continue' : 'Create account'}
        </button>
        {step === 2 && <button className="auth-link-btn" type="button" onClick={() => setStep(1)} disabled={isLoading}><ArrowLeft size={14} aria-hidden="true" /> Back to your details</button>}
      </form>
    </AuthLayout>
  );
}
