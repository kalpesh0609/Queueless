import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useQueue } from '../store/QueueContext';
import type { UserRole } from '../types/queueless';

const ROLE_DESTINATIONS: Record<UserRole, string> = {
  customer: '/customer',
  staff: '/staff',
  org_admin: '/org-admin',
  super_admin: '/super-admin',
};

const QUICK_ACCOUNTS: Array<{
  role: UserRole;
  title: string;
  email: string;
  desc: string;
}> = [
  {
    role: 'customer',
    title: 'Customer',
    email: 'aarav.mehta@example.com',
    desc: 'Find centres, book tokens, track live queue position & QR pass',
  },
  {
    role: 'staff',
    title: 'Staff / Operator',
    email: 'priya.nair@stjudemedical.org',
    desc: 'Call next token, verify QR codes, serve, skip, and transfer turns',
  },
  {
    role: 'org_admin',
    title: 'Organisation Admin',
    email: 'dr.kavita@stjudemedical.org',
    desc: 'Manage branches, departments, services, counters, staff & reports',
  },
  {
    role: 'super_admin',
    title: 'Super Admin',
    email: 'admin@queueless.app',
    desc: 'Approve organisations, audit platform logs, complaints & analytics',
  },
];

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { loginAsRole, loginWithCredentials, registerAccount } = useQueue();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'login') {
      const res = loginWithCredentials(email, fullName, role);
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Unable to sign in.');
        return;
      }
      navigate(ROLE_DESTINATIONS[res.data.role]);
    } else {
      const res = registerAccount({ fullName, email, phone, role });
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Unable to register account.');
        return;
      }
      navigate(ROLE_DESTINATIONS[res.data.role]);
    }
  };

  const handleQuickRole = (targetRole: UserRole) => {
    loginAsRole(targetRole);
    navigate(ROLE_DESTINATIONS[targetRole]);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <Link to="/" className="font-display text-lg font-extrabold tracking-tight text-slate-950">
          QUEULESS
        </Link>
        <Link
          to="/"
          className="text-sm font-medium text-slate-600 hover:text-slate-950 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </header>

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-6 py-12 grid lg:grid-cols-12 gap-10 items-start">
        {/* Form Card */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-slate-950">
            {mode === 'login' ? 'Sign in to Queueless' : 'Create your Queueless account'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {mode === 'login'
              ? 'Access your digital tokens, counter operations, or administration workspace.'
              : 'Join queues digitally and receive live turn alerts without standing in line.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98201 44120"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Account Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="customer">Customer / Visitor</option>
                <option value="staff">Staff / Counter Operator</option>
                <option value="org_admin">Organisation Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>

            {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
            >
              {mode === 'login' ? 'Continue to Workspace' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            {mode === 'login' ? (
              <>
                New to Queueless?{' '}
                <Link to="/signup" className="font-semibold text-blue-700 hover:text-blue-800">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-800">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>

        {/* Instant Role-Based Preview Access */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-blue-700" />
            <span>One-Click Role Access</span>
          </div>
          <p className="text-sm text-slate-600">
            Jump directly into any of the four role-based dashboards with realistic pre-loaded
            queues, tokens, and analytics.
          </p>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {QUICK_ACCOUNTS.map((acct) => (
              <button
                key={acct.role}
                type="button"
                onClick={() => handleQuickRole(acct.role)}
                className="w-full p-4 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-950">{acct.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{acct.email}</p>
                  <p className="text-xs text-slate-600 mt-1">{acct.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
