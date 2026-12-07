import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Monitor, X } from 'lucide-react';
import { useQueue } from '../store/QueueContext';
import type { UserRole } from '../types/queueless';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface DashboardShellProps {
  roleLabel: string;
  breadcrumb: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const ROLE_PORTALS: Array<{ role: UserRole; label: string; path: string }> = [
  { role: 'customer', label: 'Customer', path: '/customer' },
  { role: 'staff', label: 'Staff Operator', path: '/staff' },
  { role: 'org_admin', label: 'Org Admin', path: '/org-admin' },
  { role: 'super_admin', label: 'Super Admin', path: '/super-admin' },
];

export function DashboardShell({
  roleLabel,
  breadcrumb,
  navItems,
  activeTab,
  onSelectTab,
  headerAction,
  children,
}: DashboardShellProps) {
  const { currentUser, loginAsRole, logout } = useQueue();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleRoleSwitch = (role: UserRole, path: string) => {
    loginAsRole(role);
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
          <Link
            to="/"
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
          >
            QUEULESS
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-4 border-b border-slate-100">
          <p className="text-xs text-slate-500">{roleLabel}</p>
          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
            {currentUser?.fullName ?? 'Guest Visitor'}
          </p>
          <p className="text-xs text-slate-500 truncate">{currentUser?.email}</p>
        </div>

        <nav className="px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-blue-200' : 'text-blue-700 font-semibold'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div>
          <p className="px-2 mb-1.5 text-xs text-slate-500">Switch Demo Workspace</p>
          <div className="grid grid-cols-2 gap-1.5">
            {ROLE_PORTALS.map((portal) => {
              const isCurrent = currentUser?.role === portal.role;
              return (
                <button
                  key={portal.role}
                  type="button"
                  onClick={() => handleRoleSwitch(portal.role, portal.path)}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md border text-left truncate transition-colors ${
                    isCurrent
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {portal.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <Link
            to="/display"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 whitespace-nowrap"
          >
            <Monitor className="h-3.5 w-3.5" />
            Display Screen
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900">{roleLabel}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span>{breadcrumb}</span>
            </div>
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
