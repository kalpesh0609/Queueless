import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Landmark,
  GraduationCap,
  HeartPulse,
  Layers,
  Monitor,
  QrCode,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useQueue } from '../store/QueueContext';
import { QueueStatusLabel, SafeImage } from '../components/StatusText';
import type { OrgCategory } from '../types/queueless';

const HERO_IMG = '/src/assets/images/hero_service_lounge_1796647137708.jpg';
const HOSPITAL_IMG = '/src/assets/images/sector_hospital_clinic_1796647138570.jpg';
const BANKING_IMG = '/src/assets/images/sector_modern_banking_1796647139889.jpg';

const FAQS = [
  {
    q: 'Do visitors need to stay inside the building while waiting?',
    a: 'No. Once you receive your digital token, you can wait at home, in your car, or at a nearby cafe. Your live queue position and estimated waiting time update automatically, and notifications alert you when your turn approaches.',
  },
  {
    q: 'How is the estimated waiting time calculated?',
    a: 'Queueless calculates waiting time transparently from the number of eligible visitors ahead of your token, blended average service duration, and active open counters. Cancellations, skipped turns, and priority categories are factored in automatically.',
  },
  {
    q: 'Can hospitals or civic offices configure priority categories?',
    a: 'Yes. Organisation administrators can enable transparent, auditable priority rules such as Senior Citizen, Accessibility Support, or Staff-Verified Clinical Priority. Automated software never makes medical emergency decisions.',
  },
  {
    q: 'How do visitors verify their token at the service counter?',
    a: 'Every digital token contains a unique, non-guessable QR verification code. Operators scan or enter the reference at the desk to validate the token and advance it to Serving.',
  },
  {
    q: 'Can walk-in visitors join without creating an account?',
    a: 'Organisations can optionally display a branch Queue QR Code at reception and enable guest joining for walk-in visitors who want an immediate digital ticket.',
  },
];

export function LandingPage() {
  const { state, currentUser, loginAsRole, getQueueMetrics, joinQueue } = useQueue();
  const navigate = useNavigate();

  const [selectedDemoQueueId, setSelectedDemoQueueId] = useState(
    state.queues[0]?.id ?? 'q-hosp-opd'
  );
  const [demoGuestName, setDemoGuestName] = useState('');
  const [demoFeedback, setDemoFeedback] = useState<{ type: 'ok' | 'err'; msg: string; token?: string } | null>(
    null
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', org: '', message: '' });
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactError, setContactError] = useState('');

  const publicQueues = useMemo(
    () =>
      state.queues
        .map((q) => getQueueMetrics(q.id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m && m.organization?.approvalStatus === 'approved')),
    [state.queues, getQueueMetrics]
  );

  const selectedDemoMetrics = useMemo(
    () => publicQueues.find((m) => m.queue.id === selectedDemoQueueId) ?? publicQueues[0],
    [publicQueues, selectedDemoQueueId]
  );

  const handleEnterCustomer = (category?: OrgCategory) => {
    if (!currentUser) loginAsRole('customer');
    navigate(category ? `/customer?tab=find&category=${category}` : '/customer?tab=find');
  };

  const handleJoinDemoQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDemoMetrics) return;
    const res = joinQueue({
      queueId: selectedDemoMetrics.queue.id,
      guestName: currentUser ? undefined : demoGuestName || 'Walk-in Visitor',
    });
    if (!res.ok) {
      setDemoFeedback({ type: 'err', msg: res.error ?? 'Unable to join queue.' });
    } else if (res.data) {
      setDemoFeedback({
        type: 'ok',
        token: res.data.tokenNumber,
        msg: `Token ${res.data.tokenNumber} issued for ${selectedDemoMetrics.service?.name}.`,
      });
      setDemoGuestName('');
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || !contactForm.message.trim()) {
      setContactError('Please enter your name, a valid email address, and a message.');
      return;
    }
    setContactError('');
    setContactSubmitted(true);
    setContactForm({ name: '', email: '', org: '', message: '' });
  };

  const portalDestination =
    currentUser?.role === 'super_admin'
      ? '/super-admin'
      : currentUser?.role === 'org_admin'
      ? '/org-admin'
      : currentUser?.role === 'staff'
      ? '/staff'
      : '/customer';

  return (
    <div id="home" className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Navigation — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            QUEULESS
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#services" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Services
            </a>
            <a href="#about" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              About Us
            </a>
            <a href="#contact" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            {currentUser ? (
              <Link
                to={portalDestination}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-blue-700 mb-4">
                Skip the line, not the service.
              </p>
              <h1
                className="font-display font-extrabold tracking-tight text-slate-950 leading-[1.08]"
                style={{ fontSize: 'clamp(2.4rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
              >
                Skip the Line. Save Your Time.
              </h1>
              <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-xl">
                Join queues digitally, track your turn live and get served without standing in long
                physical lines across hospitals, banks, colleges, and civic offices.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleEnterCustomer()}
                  className="px-5 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  Join a Queue
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#live-demo"
                  className="px-5 py-3 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Find Service Centres
                </a>
                <Link
                  to="/register-organisation"
                  className="px-4 py-3 text-sm font-medium text-slate-700 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Register Your Organisation
                </Link>
              </div>
            </div>

            {/* Role Quick Access Strip for Frontend Exploration */}
            <div className="mt-10 pt-6 border-t border-slate-200">
              <p className="text-xs text-slate-500 mb-3">
                Explore Interactive Workspaces · Real-time state synced across tabs
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => {
                    loginAsRole('customer');
                    navigate('/customer');
                  }}
                  className="text-slate-800 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Customer Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loginAsRole('staff');
                    navigate('/staff');
                  }}
                  className="text-slate-800 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Staff Operator Console
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loginAsRole('org_admin');
                    navigate('/org-admin');
                  }}
                  className="text-slate-800 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Organisation Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loginAsRole('super_admin');
                    navigate('/super-admin');
                  }}
                  className="text-slate-800 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Super Admin
                </button>
                <Link
                  to="/display"
                  className="text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Public Lobby Display
                </Link>
              </div>
            </div>
          </div>

          {/* Right Hero Visual + Live Preview */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white flex-1 min-h-[340px] flex flex-col">
              <div className="relative flex-1 min-h-[240px]">
                <SafeImage
                  src={HERO_IMG}
                  alt="Calm sunlit hospital and civic reception lounge with seated visitors using digital queue tokens"
                  fallbackTitle="Modern Digital Queue Reception Lounge"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-xs text-slate-200">
                      {selectedDemoMetrics?.organization?.name ?? 'St. Jude Metro Medical Center'} ·{' '}
                      {selectedDemoMetrics?.branch?.name ?? 'Central Outpatient Wing'}
                    </p>
                    <p className="font-display text-lg font-bold mt-0.5">
                      {selectedDemoMetrics?.service?.name ?? 'General Physician Consultation'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-slate-200">Now Serving</p>
                    <p className="font-mono text-2xl font-bold tabular-nums">
                      {selectedDemoMetrics?.currentlyServing?.tokenNumber ?? 'H-003'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Live Queue Preview Bar */}
              <div className="grid grid-cols-3 divide-x divide-slate-200 bg-white">
                <div className="p-4">
                  <p className="text-xs text-slate-500">Waiting Ahead</p>
                  <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
                    {selectedDemoMetrics?.waitingTokens.length ?? 3}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">Est. Wait Time</p>
                  <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
                    ~{selectedDemoMetrics?.estimatedWaitMinutes ?? 9} min
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">Active Counters</p>
                  <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
                    {selectedDemoMetrics?.activeCountersCount ?? 2}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Key Operational Proof Strip */}
        <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {state.organizations.filter((o) => o.approvalStatus === 'approved').length} Active
            </p>
            <p className="text-sm text-slate-600 mt-1">Verified multi-branch service networks</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {state.queues.filter((q) => q.status === 'open').length} Open Queues
            </p>
            <p className="text-sm text-slate-600 mt-1">Real-time sequences with zero collisions</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {state.tokens.length} Tokens
            </p>
            <p className="text-sm text-slate-600 mt-1">Tracked today with QR desk verification</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">4 Roles</p>
            <p className="text-sm text-slate-600 mt-1">Customer, Staff, Org Admin &amp; Super Admin</p>
          </div>
        </div>
      </section>

      {/* Section 1: How Queueless Works */}
      <section id="how-it-works" className="bg-white border-y border-slate-200 py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-blue-700">How Queueless Works</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
              Four clear steps from booking to counter service
            </h2>
          </div>

          <div className="mt-12 grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: '01',
                title: 'Choose Service Centre',
                desc: 'Browse verified hospitals, banks, colleges, or government offices by branch, department, and live wait estimate.',
              },
              {
                num: '02',
                title: 'Receive Digital Token',
                desc: 'Generate a unique sequence token (such as H-005 or B-012) paired with a non-guessable QR verification code.',
              },
              {
                num: '03',
                title: 'Track Turn Live',
                desc: 'Wait anywhere while watching the currently serving counter, eligible visitors ahead, and updated ETA in real time.',
              },
              {
                num: '04',
                title: 'Verify & Get Served',
                desc: 'Receive an alert when 5 and 2 turns remain, walk straight to your assigned counter, and scan your token QR.',
              },
            ].map((step) => (
              <div key={step.num} className="pt-6 border-t border-slate-200">
                <p className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                  {step.num}.
                </p>
                <h3 className="font-display text-lg font-bold text-slate-950 mt-2">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2 & 3: Supported Service Categories + Why Choose Queueless */}
      <section id="services" className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-blue-700">Supported Service Categories</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
              Built for high-footfall public and private organisations
            </h2>
          </div>
          <button
            type="button"
            onClick={() => handleEnterCustomer()}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            Browse all centres
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Asymmetric Editorial Grid */}
        <div className="mt-10 grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="h-56 overflow-hidden">
              <SafeImage
                src={HOSPITAL_IMG}
                alt="Hospital outpatient clinic lounge"
                fallbackTitle="Hospitals & Outpatient Clinics"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Healthcare · OPD &amp; Diagnostics</span>
                  <HeartPulse className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950 mt-2">
                  Hospitals &amp; Clinics
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Reduce crowded waiting rooms across general medicine, pathology labs, and pharmacy
                  desks with auditable senior and clinical priority queues.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleEnterCustomer('hospital')}
                className="mt-5 text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 self-start"
              >
                View Hospital Queues <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="h-56 overflow-hidden">
              <SafeImage
                src={BANKING_IMG}
                alt="Modern retail bank advisory hall"
                fallbackTitle="Banks & Financial Branches"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Banking · Tellers &amp; Advisory</span>
                  <Landmark className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950 mt-2">
                  Banks &amp; Financial Centres
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Separate quick cash counter transactions from longer loan and KYC advisory desks
                  with multi-counter load balancing and cross-desk transfers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleEnterCustomer('bank')}
                className="mt-5 text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 self-start"
              >
                View Bank Queues <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 3 Clean Typographic Category Cards */}
          {[
            {
              category: 'college' as OrgCategory,
              meta: 'Education · Registrar & Admissions',
              title: 'Colleges & Universities',
              desc: 'Streamline semester fee windows, transcript pickup, and student aid offices during peak enrollment weeks.',
              icon: <GraduationCap className="h-4 w-4 text-slate-400" />,
            },
            {
              category: 'government' as OrgCategory,
              meta: 'Civic · Passports & Licensing',
              title: 'Government Offices',
              desc: 'Provide transparent daily capacity caps, public lobby displays, and accessible citizen service windows.',
              icon: <Building2 className="h-4 w-4 text-slate-400" />,
            },
            {
              category: 'other' as OrgCategory,
              meta: 'Enterprise · Telecom & Service Hubs',
              title: 'Other Service Centres',
              desc: 'Deploy multi-branch digital ticketing for vehicle service bays, telecom centres, and visa facilities.',
              icon: <Layers className="h-4 w-4 text-slate-400" />,
            },
          ].map((item) => (
            <div
              key={item.category}
              className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{item.meta}</span>
                  {item.icon}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-950 mt-2">{item.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => handleEnterCustomer(item.category)}
                className="mt-5 text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 self-start"
              >
                Explore Queues <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4 & 5: Why Choose Queueless + Benefits for Customers & Organisations */}
      <section id="about" className="bg-white border-y border-slate-200 py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-blue-700">Why Choose Queueless</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
              Designed for calm lobbies and measurable counter efficiency
            </h2>
          </div>

          <div className="mt-12 grid lg:grid-cols-2 gap-12">
            {/* Benefits for Customers */}
            <div className="pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Benefits for Customers
                </h3>
                <Users className="h-5 w-5 text-slate-400" />
              </div>
              <ul className="mt-6 space-y-4">
                {[
                  'Wait from anywhere instead of standing in crowded corridors.',
                  'See exact eligible visitors ahead — automatically adjusted for cancellations and skips.',
                  'Transparent estimated waiting time calculated from live counter throughput.',
                  'In-app and browser turn alerts at 5 ahead, 2 ahead, and counter call.',
                  'Instant QR token pass with one-click cancellation if plans change.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm text-slate-700">
                    <Check className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Benefits for Organisations */}
            <div className="pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Benefits for Organisations
                </h3>
                <ShieldCheck className="h-5 w-5 text-slate-400" />
              </div>
              <ul className="mt-6 space-y-4">
                {[
                  'Multi-branch, multi-department, and multi-counter architecture out of the box.',
                  'Strict token state enforcement prevents duplicate calls or unauthorised status edits.',
                  'Configurable daily token limits, operating hours, and auditable priority rules.',
                  'One-click token transfers between departments with preserved priority.',
                  'Real-time peak-hour analytics, counter performance metrics, and CSV report export.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm text-slate-700">
                    <Check className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Live Queue Demonstration */}
      <section id="live-demo" className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-blue-700">Live Queue Demonstration</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
              Try the live digital token engine right now
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Select an active service centre below to inspect real-time counter status or issue a
              working digital token. Open the Staff Console or Display Screen in another tab to see
              live cross-tab sync.
            </p>
          </div>
          <Link
            to="/display"
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Monitor className="h-4 w-4" />
            Launch Public Display
          </Link>
        </div>

        <div className="mt-8 grid lg:grid-cols-12 gap-6 items-start">
          {/* Queue selector list */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {publicQueues.map((m) => {
              const selected = selectedDemoMetrics?.queue.id === m.queue.id;
              return (
                <button
                  key={m.queue.id}
                  type="button"
                  onClick={() => {
                    setSelectedDemoQueueId(m.queue.id);
                    setDemoFeedback(null);
                  }}
                  className={`w-full text-left p-5 transition-colors flex items-center justify-between gap-4 ${
                    selected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="truncate">{m.organization?.name}</span>
                      <span aria-hidden="true">·</span>
                      <QueueStatusLabel status={m.queue.status} />
                    </div>
                    <p className="font-display font-bold text-slate-950 mt-1 truncate">
                      {m.service?.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {m.branch?.name} · {m.department?.name}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-base font-bold text-slate-950 tabular-nums">
                      {m.currentlyServing?.tokenNumber ?? 'Ready'}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {m.waitingTokens.length} waiting · ~{m.estimatedWaitMinutes}m
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive quick-join panel */}
          {selectedDemoMetrics && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs text-slate-500">
                {selectedDemoMetrics.organization?.name} · {selectedDemoMetrics.branch?.city}
              </p>
              <h3 className="font-display text-xl font-bold text-slate-950 mt-1">
                {selectedDemoMetrics.service?.name}
              </h3>

              <div className="mt-5 grid grid-cols-3 gap-4 py-4 border-y border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Serving</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {selectedDemoMetrics.currentlyServing?.tokenNumber ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Est. Wait</p>
                  <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                    ~{selectedDemoMetrics.estimatedWaitMinutes}m
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Remaining</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {selectedDemoMetrics.remainingCapacity}
                  </p>
                </div>
              </div>

              <form onSubmit={handleJoinDemoQueue} className="mt-5 space-y-4">
                {!currentUser && (
                  <div>
                    <label
                      htmlFor="demo-guest-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Your Name (Guest Quick-Join)
                    </label>
                    <input
                      id="demo-guest-name"
                      type="text"
                      value={demoGuestName}
                      onChange={(e) => setDemoGuestName(e.target.value)}
                      placeholder="e.g., Anjali Sharma"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                  >
                    Generate Live Token
                  </button>
                  <Link
                    to={`/join/${selectedDemoMetrics.queue.qrJoinCode}`}
                    className="px-3.5 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <QrCode className="h-4 w-4" />
                    QR Join Page
                  </Link>
                </div>
              </form>

              {demoFeedback && (
                <div
                  className={`mt-4 p-3.5 rounded-lg border text-sm ${
                    demoFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <p className="font-medium">{demoFeedback.msg}</p>
                  {demoFeedback.type === 'ok' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) loginAsRole('customer');
                        navigate('/customer?tab=tokens');
                      }}
                      className="mt-2 text-xs font-semibold text-emerald-800 underline underline-offset-4"
                    >
                      View Digital Token &amp; QR Pass
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  Wait estimate uses {selectedDemoMetrics.avgServiceMinutes} min avg service across{' '}
                  {selectedDemoMetrics.activeCountersCount} active counter(s).
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 7: Frequently Asked Questions */}
      <section className="bg-white border-y border-slate-200 py-20">
        <div className="max-w-[900px] mx-auto px-6">
          <p className="text-sm font-medium text-blue-700">Frequently Asked Questions</p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
            Common questions about digital queue management
          </h2>

          <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-display font-semibold text-slate-950">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 leading-relaxed max-w-2xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 8: Contact Section */}
      <section id="contact" className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-blue-700">Contact Us</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 mt-2">
              Bring Queueless to your service centres
            </h2>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              Whether you operate a single clinic or a nationwide branch network, our team can help
              configure multi-department workflows, lobby display boards, and priority policies.
            </p>
            <div className="mt-8 space-y-2 text-sm text-slate-700">
              <p>
                <span className="text-slate-500">General Inquiries:</span> support@queueless.app
              </p>
              <p>
                <span className="text-slate-500">Organisation Onboarding:</span>{' '}
                onboarding@queueless.app
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            {contactSubmitted ? (
              <div className="py-8">
                <p className="font-display text-xl font-bold text-slate-950">Message Received</p>
                <p className="text-sm text-slate-600 mt-2">
                  Thank you for contacting Queueless. Our onboarding team will respond within one
                  business day.
                </p>
                <button
                  type="button"
                  onClick={() => setContactSubmitted(false)}
                  className="mt-5 px-4 py-2 text-sm font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Work Email
                    </label>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="name@organisation.org"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Organisation Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={contactForm.org}
                    onChange={(e) => setContactForm((f) => ({ ...f, org: e.target.value }))}
                    placeholder="Hospital, bank, college, or civic office"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    How can we help?
                  </label>
                  <textarea
                    rows={4}
                    value={contactForm.message}
                    onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="Tell us about your branches, daily visitor volume, or workflow needs."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                {contactError && <p className="text-xs font-medium text-rose-700">{contactError}</p>}
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Section 9: Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-slate-600">
          <div>
            <p className="font-display font-extrabold text-slate-950">QUEULESS</p>
            <p className="text-xs text-slate-500 mt-1">
              Skip the line, not the service. © {new Date().getFullYear()} Queueless.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <a href="#how-it-works" className="hover:text-slate-950">
              How It Works
            </a>
            <a href="#services" className="hover:text-slate-950">
              Services
            </a>
            <Link to="/display" className="hover:text-slate-950">
              Public Queue Display
            </Link>
            <Link to="/register-organisation" className="hover:text-slate-950">
              Register Organisation
            </Link>
            <Link to="/login" className="hover:text-slate-950">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
