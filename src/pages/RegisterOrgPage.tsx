import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useQueue } from '../store/QueueContext';
import type { OrgCategory } from '../types/queueless';

export function RegisterOrgPage() {
  const { registerOrganization, loginAsRole } = useQueue();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    category: 'hospital' as OrgCategory,
    description: '',
    address: '',
    city: '',
    branchName: 'Main Branch',
    phone: '',
    email: '',
    operatingHours: 'Mon–Sat · 08:30 – 19:00',
  });
  const [error, setError] = useState('');
  const [submittedOrg, setSubmittedOrg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = registerOrganization(form);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not register organisation.');
      return;
    }
    setSubmittedOrg(res.data.name);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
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

      <main className="max-w-2xl mx-auto px-6 py-12">
        {submittedOrg ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8">
            <CheckCircle2 className="h-8 w-8 text-emerald-700" />
            <h1 className="font-display text-2xl font-bold text-slate-950 mt-4">
              Registration Submitted for Verification
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              <strong className="text-slate-900">{submittedOrg}</strong> has been added to the
              Super Admin verification queue. Once approved, its branches and services appear live
              for customer token booking.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  loginAsRole('super_admin');
                  navigate('/super-admin');
                }}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Approve in Super Admin Panel
              </button>
              <Link
                to="/"
                className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Return Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <p className="text-xs font-medium text-blue-700">Organisation Onboarding</p>
            <h1 className="font-display text-2xl font-bold text-slate-950 mt-1">
              Register Your Organisation
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              Submit your service centre details for verification to start issuing digital tokens
              across branches and counters.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Organisation Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g., Apollo City Hospital"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as OrgCategory }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    <option value="hospital">Hospital / Clinic</option>
                    <option value="bank">Bank / Financial</option>
                    <option value="college">College / University</option>
                    <option value="government">Government Office</option>
                    <option value="other">Other Service</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Briefly describe services and departments"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Primary Branch Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.branchName}
                    onChange={(e) => setForm((f) => ({ ...f, branchName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">City</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="Bengaluru"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Street, sector, landmark"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="ops@org.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+91 80 4000 1000"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Operating Hours
                  </label>
                  <input
                    type="text"
                    value={form.operatingHours}
                    onChange={(e) => setForm((f) => ({ ...f, operatingHours: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>

              {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
              >
                Submit Organisation for Verification
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
