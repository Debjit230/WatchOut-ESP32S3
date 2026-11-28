import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useScroll } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Award,
  Bell,
  CalendarCheck,
  CheckCircle2,
  GraduationCap,
  Leaf,
  LayoutDashboard,
  LogIn,
  Menu,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TiltCard } from '@/components/ui/TiltCard';
import { getHomePathForRole, useAuth } from '@/context/AuthContext';
import { useCountUp } from '@/hooks/useCountUp';
import { useReducedMotion } from '@/hooks/useReducedMotion';

// Lazy-load the 3D scene so text and controls paint immediately
const LandingScene = lazy(() => import('@/components/three/LandingScene'));

const NAV_LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'roles', label: 'Roles' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'impact', label: 'Impact' },
];

const FEATURES = [
  {
    icon: GraduationCap,
    title: 'Student profiles',
    description:
      'Centralized academic records with roll numbers, batch years, semesters, and guardian contacts.',
  },
  {
    icon: CalendarCheck,
    title: 'Attendance tracking',
    description:
      'Fast daily roll-call marking with instant percentage calculations and <70% shortage alerts.',
  },
  {
    icon: Award,
    title: 'Marks and results',
    description:
      'Structured scoring across assignments, internals, midterms, and finals with CGPA estimates.',
  },
  {
    icon: Bell,
    title: 'Notice board',
    description:
      'Targeted campus announcements filtered by audience and priority so critical updates stand out.',
  },
  {
    icon: LayoutDashboard,
    title: 'Role-based dashboards',
    description:
      'Tailored workspaces for Students, Faculty, and Admins showing only relevant metrics and actions.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure access',
    description:
      'Protected routes and strict role verification ensure every academic record stays in trusted hands.',
  },
];

const ROLE_CARDS = [
  {
    role: 'Student',
    badge: 'info' as const,
    summary: 'Stay on top of attendance, grades, and campus circulars in real time.',
    capabilities: [
      'Track course-wise & overall attendance percentages',
      'View internal, midterm, and estimated CGPA results',
      'Receive urgent notices targeted to your semester',
      'Spot attendance warnings early before exams',
    ],
  },
  {
    role: 'Faculty',
    badge: 'warning' as const,
    summary: 'Streamline classroom attendance and assessment grading for assigned courses.',
    capabilities: [
      'Manage enrolled student rosters per subject',
      'Mark daily PRESENT / ABSENT / LATE attendance quickly',
      'Enter & update assignment, internal, and midterm marks',
      'Monitor class performance and faculty announcements',
    ],
  },
  {
    role: 'Admin',
    badge: 'success' as const,
    summary: 'Control institutional structure, user onboarding, and campus communications.',
    capabilities: [
      'Create, edit, and manage student & faculty accounts',
      'Assign courses across CSE, LT, and FT departments',
      'Publish priority notices to students, faculty, or all',
      'Inspect campus-wide attendance & enrollment analytics',
    ],
  },
];

const FLOW_STEPS = [
  { step: '01', title: 'USER LOGIN', detail: 'Authenticate with institutional credentials' },
  { step: '02', title: 'ROLE CHECK', detail: 'Verify Student, Faculty, or Admin permissions' },
  { step: '03', title: 'MODULE ACTION', detail: 'Mark attendance, enter marks, or post notice' },
  { step: '04', title: 'DATABASE UPDATE', detail: 'Persist validated records cleanly' },
  { step: '05', title: 'DASHBOARD', detail: 'Live analytics & views update immediately' },
];

const STATS_CONFIG = [
  { target: 3, suffix: '', label: 'role dashboards' },
  { target: 10, suffix: '+', label: 'modules' },
  { target: 100, suffix: '%', label: 'paperless' },
  { target: 24, suffix: '/7', label: 'access' },
];

function StatCounter({
  target,
  suffix,
  label,
  inView,
}: {
  target: number;
  suffix: string;
  label: string;
  inView: boolean;
}) {
  const count = useCountUp(target, inView);
  return (
    <Card className="text-center">
      <p className="gradient-text text-4xl font-extrabold sm:text-5xl">
        {count}
        {suffix}
      </p>
      <p className="mt-2 text-sm font-medium uppercase tracking-wider text-muted">{label}</p>
    </Card>
  );
}

/**
 * Scroll-reactive 3D landing page for the Student Management System.
 */
export function Home() {
  const { isAuthenticated, user } = useAuth();
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const statsRef = useRef<HTMLDivElement>(null);
  const statsInView = useInView(statsRef, { once: true, amount: 0.3 });

  const stepperRef = useRef<HTMLDivElement>(null);
  const stepperInView = useInView(stepperRef, { once: true, amount: 0.3 });

  const ctaPath = isAuthenticated && user ? getHomePathForRole(user.role) : '/login';
  const ctaLabel = isAuthenticated && user ? 'Go to dashboard' : 'Login';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:border focus:border-primary focus:bg-panel focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-glow-cyan"
      >
        Skip to content
      </a>

      {/* Lazy-loaded 3D Digital Campus scene fixed behind scrolling content */}
      <Suspense fallback={null}>
        <LandingScene scrollProgress={scrollYProgress} />
      </Suspense>

      {/* Subtle contrast vignette so typography stays legible over 3D geometry */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-[5] bg-gradient-to-b from-black/45 via-black/35 to-black/75"
      />

      {/* a. Sticky Glass Navbar */}
      <header className="glass sticky top-0 z-40 border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Student Management System Home">
            <Logo size="sm" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Landing navigation">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-sm font-medium text-muted transition hover:text-primary"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to={ctaPath}>
              <Button variant="primary" size="sm" leftIcon={<LogIn className="h-4 w-4" />}>
                {ctaLabel}
              </Button>
            </Link>
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="home-mobile-menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-muted hover:bg-white/10 hover:text-text md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            id="home-mobile-menu"
            className="border-t border-white/10 bg-panel/95 px-4 py-4 backdrop-blur-md md:hidden"
          >
            <div className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="min-h-11 rounded-xl px-3 py-2 text-left text-sm font-medium text-muted hover:bg-white/5 hover:text-primary"
                >
                  {item.label}
                </button>
              ))}
              <Link to={ctaPath} onClick={() => setMobileMenuOpen(false)} className="pt-2">
                <Button variant="primary" className="w-full" leftIcon={<LogIn className="h-4 w-4" />}>
                  {ctaLabel}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* b. Hero Section */}
        <section className="relative flex min-h-screen items-center justify-center px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto w-full max-w-4xl text-center">
            <div className="glass mx-auto rounded-3xl p-6 sm:p-12">
              <Badge variant="info" className="mb-6 max-w-full flex-wrap justify-center text-center">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>DEV&lt;/&gt;NEXUS | EdTech / Digital Campus</span>
              </Badge>

              <h1 className="gradient-text text-[clamp(2rem,5.5vw,3.75rem)] font-extrabold leading-[1.1] tracking-tight">
                One platform for your entire campus
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base text-muted sm:text-lg">
                Manage student profiles, real-time attendance, assessment results, and campus
                notices in one unified workspace built for students, faculty, and administrators.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Link to="/login">
                  <Button
                    variant="primary"
                    size="lg"
                    leftIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Get started
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => scrollToSection('how-it-works')}
                >
                  See how it works
                </Button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('features')}
              aria-label="Scroll to features"
              className="mt-10 inline-flex flex-col items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-muted transition hover:text-primary"
            >
              <span>Scroll to explore</span>
              <motion.span
                animate={reducedMotion ? undefined : { y: [0, 6, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              >
                <ArrowDown className="h-4 w-4 text-primary" />
              </motion.span>
            </button>
          </div>
        </section>

        {/* c. Features Section */}
        <section
          id="features"
          className="scroll-mt-20 flex min-h-screen items-center px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-12">
            <Reveal>
              <SectionHeading
                eyebrow="Core Capabilities"
                title="Built for everyday campus workflows"
                subtitle="Six tightly integrated modules replacing scattered spreadsheets and notice boards."
              />
            </Reveal>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <Reveal key={feature.title} delay={index * 0.06}>
                    <Card className="h-full">
                      <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/35 bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-semibold text-text">{feature.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {feature.description}
                      </p>
                    </Card>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* d. Roles Section */}
        <section
          id="roles"
          className="scroll-mt-20 flex min-h-screen items-center px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-12">
            <Reveal>
              <SectionHeading
                eyebrow="Role Workspaces"
                title="Tailored views for every campus member"
                subtitle="Hover over a card to inspect what each role can access inside SMS."
              />
            </Reveal>

            <div className="grid gap-6 lg:grid-cols-3">
              {ROLE_CARDS.map((card, index) => (
                <Reveal key={card.role} delay={index * 0.08}>
                  <TiltCard className="flex h-full flex-col justify-between p-7">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-2xl font-bold text-text">{card.role}</h3>
                        <Badge variant={card.badge}>{card.role}</Badge>
                      </div>
                      <p className="mt-3 text-sm text-muted">{card.summary}</p>

                      <ul className="mt-6 space-y-3">
                        {card.capabilities.map((cap) => (
                          <li key={cap} className="flex items-start gap-2.5 text-sm text-text/90">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8 border-t border-white/10 pt-4">
                      <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
                        <span>Try {card.role} demo</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </TiltCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* e. How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-20 flex min-h-screen items-center px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-12">
            <Reveal>
              <SectionHeading
                eyebrow="System Flow"
                title="How it works"
                subtitle="Every request passes through role verification before updating live academic dashboards."
              />
            </Reveal>

            <div ref={stepperRef} className="glass rounded-3xl p-6 sm:p-10">
              {/* Animated horizontal progress line (desktop) */}
              <div className="relative hidden lg:block">
                <div className="absolute left-8 right-8 top-6 h-0.5 bg-white/10" />
                <motion.div
                  initial={{ scaleX: reducedMotion ? 1 : 0 }}
                  animate={stepperInView ? { scaleX: 1 } : undefined}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  style={{ originX: 0 }}
                  className="absolute left-8 right-8 top-6 h-0.5 bg-gradient-to-r from-primary to-accent"
                />
              </div>

              <div className="relative grid gap-6 lg:grid-cols-5">
                {FLOW_STEPS.map((item, idx) => (
                  <Reveal key={item.step} delay={idx * 0.08}>
                    <div className="flex flex-col items-start lg:items-center lg:text-center">
                      <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/50 bg-panel text-sm font-bold text-primary shadow-glow-cyan">
                        {item.step}
                      </div>
                      <h3 className="mt-4 text-sm font-bold tracking-wider text-text">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.detail}</p>
                    </div>
                  </Reveal>
                ))}
              </div>

              <div className="mt-8 rounded-2xl border border-primary/25 bg-panel-light/70 p-4 text-center text-sm text-text">
                <span className="font-semibold text-primary">Example flow: </span>
                Faculty marks attendance; the system validates access, saves the record and updates
                the student&apos;s attendance view.
              </div>
            </div>
          </div>
        </section>

        {/* f. Stats Section */}
        <section className="flex min-h-[70vh] items-center px-4 py-20 sm:px-6 lg:px-8">
          <div ref={statsRef} className="mx-auto w-full max-w-6xl space-y-12">
            <Reveal>
              <SectionHeading
                eyebrow="By The Numbers"
                title="Built for reliability at campus scale"
              />
            </Reveal>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STATS_CONFIG.map((stat) => (
                <StatCounter
                  key={stat.label}
                  target={stat.target}
                  suffix={stat.suffix}
                  label={stat.label}
                  inView={statsInView}
                />
              ))}
            </div>
          </div>
        </section>

        {/* g. Impact Section */}
        <section
          id="impact"
          className="scroll-mt-20 flex min-h-screen items-center px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-12">
            <Reveal>
              <SectionHeading
                eyebrow="Digital Campus Impact"
                title="Meaningful value across campus"
                subtitle="Designed to improve transparency, cut operational effort, and reduce paper waste."
              />
            </Reveal>

            <div className="grid gap-6 md:grid-cols-3">
              <Reveal delay={0}>
                <Card className="h-full">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/35 bg-primary/10 text-primary">
                    <Users className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold text-text">Social</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Better communication and transparency between students, faculty, and campus
                    administrators through real-time notices and clear attendance tracking.
                  </p>
                </Card>
              </Reveal>

              <Reveal delay={0.08}>
                <Card className="h-full">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-accent/45 bg-accent/15 text-primary">
                    <TrendingDown className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold text-text">Economic</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Less paper, fewer manual registers, and significantly reduced administrative time
                    spent compiling semester attendance and mark sheets.
                  </p>
                </Card>
              </Reveal>

              <Reveal delay={0.16}>
                <Card className="h-full">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-success/40 bg-success/10 text-success">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold text-text">Environmental</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Reduced printing of attendance sheets, notice circulars, and physical archive
                    storage across every academic department.
                  </p>
                </Card>
              </Reveal>
            </div>
          </div>
        </section>

        {/* h. Final CTA Band */}
        <section className="px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl">
            <Reveal>
              <div className="glass rounded-3xl p-6 text-center shadow-glow-indigo sm:p-12">
                <h2 className="gradient-text text-[clamp(1.65rem,3.6vw,2.5rem)] font-extrabold leading-tight">
                  Experience the digital campus today
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-sm text-muted sm:text-base">
                  Sign in with one click using our built-in Student, Faculty, or Admin demo
                  accounts.
                </p>
                <div className="mt-7 flex justify-center">
                  <Link to="/login">
                    <Button
                      variant="primary"
                      size="lg"
                      leftIcon={<Sparkles className="h-4 w-4" />}
                    >
                      Try the live demo
                    </Button>
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      {/* i. Footer */}
      <footer className="glass border-t border-white/10 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <Logo size="sm" />
          <div className="space-y-1 text-left sm:text-right">
            <p className="text-sm font-semibold text-text">Team Rosogolla Runtime</p>
            <p className="text-xs text-muted">
              Government College of Engineering and Leather Technology
            </p>
            <p className="text-xs font-medium text-primary">
              DEV&lt;/&gt;NEXUS | Code. Innovate. Dominate.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
