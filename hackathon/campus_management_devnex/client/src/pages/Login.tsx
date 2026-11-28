import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getHomePathForRole, useAuth } from '@/context/AuthContext';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/cn';
import type { Role } from '@/types';
import { getErrorMessage } from '@/utils/getErrorMessage';

const LoginScene = lazy(() => import('@/components/three/LoginScene'));

interface LocationState {
  from?: {
    pathname: string;
    search?: string;
  };
}

interface DemoAccount {
  role: Role;
  label: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: 'STUDENT', label: 'Student', email: 'student1@gcelt.edu', password: 'Student@123' },
  { role: 'FACULTY', label: 'Faculty', email: 'faculty1@gcelt.edu', password: 'Faculty@123' },
  { role: 'ADMIN', label: 'Admin', email: 'admin@gcelt.edu', password: 'Admin@123' },
];

const TAGLINES = [
  'Code. Innovate. Dominate.',
  'Real-time attendance, marks & notices.',
  'Built for GCELT Digital Campus.',
];

const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  ADMIN: 'Admin',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Split-screen 3D login page with role-reactive Three.js scene and demo credentials.
 */
export function Login() {
  const { isAuthenticated, user, login } = useAuth();
  const { showToast } = useToast();
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const emailInputRef = useRef<HTMLInputElement>(null);

  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoFilledHint, setDemoFilledHint] = useState(false);

  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [justLoggedIn, setJustLoggedIn] = useState(false);
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [taglineIndex, setTaglineIndex] = useState(0);

  useEffect(() => {
    emailInputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const interval = window.setInterval(() => {
      setTaglineIndex((prev) => (prev + 1) % TAGLINES.length);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [reducedMotion]);

  // Redirect immediately if user arrives at /login already authenticated
  if (isAuthenticated && user && !justLoggedIn) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleSelectRole = (account: DemoAccount) => {
    setSelectedRole(account.role);
    setEmail(account.email);
    setPassword(account.password);
    setEmailError(undefined);
    setPasswordError(undefined);
    setFormError(null);
    setDemoFilledHint(true);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmail(text);
      window.setTimeout(() => setCopiedEmail(null), 1600);
    } catch {
      showToast({ message: 'Unable to copy to clipboard', variant: 'warning' });
    }
  };

  const validate = (): boolean => {
    let valid = true;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError('Email is required');
      valid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Enter a valid email address');
      valid = false;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError('Password is required');
      valid = false;
    } else {
      setPasswordError(undefined);
    }

    return valid;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!validate()) {
      setShakeCount((prev) => prev + 1);
      return;
    }

    setSubmitting(true);
    setJustLoggedIn(true);

    try {
      const session = await login(email.trim(), password);

      if (selectedRole && selectedRole !== session.user.role) {
        showToast({
          message: `Logged in as ${ROLE_LABELS[session.user.role]}`,
          variant: 'info',
        });
      }

      setLoginSuccess(true);

      const fromPath = state?.from?.pathname
        ? `${state.from.pathname}${state.from.search ?? ''}`
        : null;
      const destination = fromPath || getHomePathForRole(session.user.role);

      window.setTimeout(() => {
        navigate(destination, { replace: true });
      }, reducedMotion ? 100 : 600);
    } catch (err) {
      setJustLoggedIn(false);
      setFormError(getErrorMessage(err, 'Unable to sign in'));
      setShakeCount((prev) => prev + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen overflow-x-hidden bg-background lg:grid-cols-2">
      {/* Left Half: Interactive 3D Scene (Desktop) */}
      <section className="relative hidden overflow-hidden border-r border-white/10 lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <LoginScene role={selectedRole} />
          </Suspense>
        </div>

        <div className="relative z-10">
          <Logo size="lg" />
        </div>

        <div className="glass relative z-10 max-w-md rounded-2xl p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {selectedRole ? `${ROLE_LABELS[selectedRole]} Portal` : 'Digital Campus Portal'}
          </p>
          <h2 className="gradient-text mt-2 text-2xl font-bold">
            Student Management System
          </h2>
          <div className="mt-2 min-h-[1.5rem]">
            <AnimatePresence mode="wait">
              <motion.p
                key={taglineIndex}
                initial={reducedMotion ? undefined : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="text-sm text-muted"
              >
                {TAGLINES[taglineIndex]}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Right Half: Login Form */}
      <section className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        {/* Compact mobile gradient strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-primary/15 via-accent/10 to-transparent lg:hidden"
        />

        <div className="relative z-10 w-full max-w-md space-y-5">
          <Card className="p-6 sm:p-8">
            <div className="mb-6 space-y-2">
              <Logo size="md" />
              <h1 className="pt-2 text-2xl font-bold text-text">Welcome back</h1>
              <p className="text-sm text-muted">
                Choose your role or enter your institutional credentials.
              </p>
            </div>

            {/* 3-way animated segmented role selector */}
            <div
              role="tablist"
              aria-label="Select demo role"
              className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-background/70 p-1"
            >
              {DEMO_ACCOUNTS.map((account) => {
                const isSelected = selectedRole === account.role;
                return (
                  <button
                    key={account.role}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectRole(account)}
                    className={cn(
                      'relative min-h-11 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:min-h-0',
                      isSelected ? 'text-text' : 'text-muted hover:text-text'
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="login-role-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-primary/30 to-accent/40 border border-primary/50"
                      />
                    )}
                    <span className="relative z-10">{account.label}</span>
                  </button>
                );
              })}
            </div>

            {demoFilledHint && (
              <p className="mb-4 text-xs text-primary">
                Demo account filled in. You can edit it.
              </p>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                ref={emailInputRef}
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(undefined);
                }}
                placeholder="you@gcelt.edu"
                leftIcon={<Mail className="h-4 w-4" />}
                error={emailError}
                required
              />

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(undefined);
                  }}
                  placeholder="••••••••"
                  leftIcon={<Lock className="h-4 w-4" />}
                  error={passwordError}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-[30px] inline-flex min-h-11 min-w-11 items-center justify-center rounded-md p-1 text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:right-3 sm:top-[38px] sm:min-h-0 sm:min-w-0"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Animated error alert with aria-live */}
              <div aria-live="polite">
                {formError && (
                  <motion.div
                    key={shakeCount}
                    initial={reducedMotion ? undefined : { x: 0 }}
                    animate={reducedMotion ? undefined : { x: [-8, 8, -6, 6, -3, 3, 0] }}
                    transition={{ duration: 0.35 }}
                    role="alert"
                    className="rounded-xl border border-danger/45 bg-danger/15 px-3.5 py-2.5 text-xs font-medium text-danger"
                  >
                    {formError}
                  </motion.div>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                loading={submitting}
                disabled={loginSuccess}
                leftIcon={
                  loginSuccess ? (
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )
                }
              >
                {loginSuccess ? 'Signed in!' : 'Sign In'}
              </Button>
            </form>

            {/* Collapsible Demo Credentials Box */}
            <div className="mt-6 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setCredentialsOpen((prev) => !prev)}
                aria-expanded={credentialsOpen}
                className="flex min-h-11 w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted hover:text-primary sm:min-h-0"
              >
                <span>Demo credentials</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 transition-transform duration-200',
                    credentialsOpen && 'rotate-180'
                  )}
                />
              </button>

              {credentialsOpen && (
                <div className="mt-3 space-y-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <div
                      key={account.role}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-panel-light/60 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-text">{account.label}</p>
                        <p className="truncate text-muted">
                          {account.email} &bull; {account.password}
                        </p>
                      </div>
                      <div className="ml-2 flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(account.email)}
                          aria-label={`Copy ${account.label} email`}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-primary hover:border-primary/50 sm:min-h-0 sm:px-2"
                        >
                          {copiedEmail === account.email ? (
                            <>
                              <Check className="h-3 w-3 text-success" />
                              <span>Email</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Email</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(account.password)}
                          aria-label={`Copy ${account.label} password`}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-muted hover:border-primary/50 hover:text-primary sm:min-h-0 sm:px-2"
                        >
                          {copiedEmail === account.password ? (
                            <>
                              <Check className="h-3 w-3 text-success" />
                              <span>Pass</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Pass</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <div className="text-center">
            <Link to="/" className="text-xs font-medium text-muted hover:text-primary">
              &larr; Back to home
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
