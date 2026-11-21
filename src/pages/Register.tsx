import AuthExperience from '@/components/experience/AuthExperience';
import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ArrowLeft, ArrowRight, ArrowUpRight, Check, Eye, EyeOff } from 'lucide-react';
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
    document.getElementById('signup-step-heading')?.focus({ preventScroll: true });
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
    <AuthExperience mode="register">
      <div className="experience-kicker">YOUR FIRST EVENT STARTS HERE</div>
      <div className="eco-signup-progress" aria-label={`Step ${step} of 2`}>
        <span className={step === 1 ? 'is-active' : 'is-complete'}>{step === 2 ? <Check size={12} /> : '01'} About you</span><i /><span className={step === 2 ? 'is-active' : ''}>02 Your access</span>
      </div>
      <div key={step} className="eco-entry-step-copy" aria-live="polite">
        <h1 className="eco-entry-title" id="signup-step-heading" tabIndex={-1}>{step === 1 ? <>Let’s begin<span>.</span></> : <>Make it yours<span>.</span></>}</h1>
        <p className="eco-entry-intro">{step === 1 ? 'A few details, then you’re on your way to understanding your event’s footprint.' : 'Create your password to open your personal impact workspace.'}</p>
      </div>
      <form onSubmit={handleSubmit} className="eco-entry-form">
        {step === 1 ? (
          <div className="eco-entry-step-fields">
            <div className="eco-field-row">
              <div className="eco-field"><Label htmlFor="firstName">First name <small>Optional</small></Label><Input id="firstName" autoComplete="given-name" placeholder="Your first name" value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={isLoading} /></div>
              <div className="eco-field"><Label htmlFor="lastName">Last name <small>Optional</small></Label><Input id="lastName" autoComplete="family-name" placeholder="Your last name" value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={isLoading} /></div>
            </div>
            <div className="eco-field"><Label htmlFor="email">Email address <small>Required</small></Label><Input id="email" type="email" autoComplete="email" placeholder="you@organisation.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} /></div>
            <div className="eco-field"><Label htmlFor="organization">Organisation <small>Optional</small></Label><Input id="organization" autoComplete="organization" placeholder="Your organisation or event studio" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} disabled={isLoading} /></div>
          </div>
        ) : (
          <div className="eco-entry-step-fields">
            <div className="eco-signup-summary"><div><span>YOUR WORKSPACE</span><strong>{organizationName || firstName || 'Your personal workspace'}</strong><p>{email}</p></div><button type="button" onClick={() => setStep(1)} disabled={isLoading}>Edit details</button></div>
            <div className="eco-field"><Label htmlFor="password">Password <small>Required</small></Label><div className="eco-password-field"><Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} aria-describedby="password-guidance" disabled={isLoading} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><p className="eco-field-hint" id="password-guidance">8+ characters, with uppercase, lowercase and a number.</p></div>
            <div className="eco-field"><Label htmlFor="confirmPassword">Confirm password <small>Required</small></Label><Input id="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} disabled={isLoading} /></div>
          </div>
        )}
        {formError && <p className="eco-entry-error" role="alert">{formError}</p>}
        <Button type="submit" className="eco-entry-submit" disabled={isLoading}>{isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating your workspace…</> : <>{step === 1 ? 'Continue to your access' : 'Create your workspace'}<ArrowRight size={17} /></>}</Button>
        {step === 2 && <button className="eco-entry-back-step" type="button" onClick={() => setStep(1)} disabled={isLoading}><ArrowLeft size={14} /> Back to your details</button>}
        <p className="eco-entry-switch">Already part of Ecobserve? <Link to="/login">Sign in <ArrowUpRight size={13} /></Link></p>
      </form>
      <div className="eco-entry-note"><span>ONE EVENT. A CLEARER PICTURE.</span><p>Start with a one-event demo. Explore more when you’re ready.</p></div>
    </AuthExperience>
  );
}
