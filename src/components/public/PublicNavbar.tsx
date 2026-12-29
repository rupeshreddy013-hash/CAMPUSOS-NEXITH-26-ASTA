import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { AppTopRoute } from '../../types/campus';
import { CampusLogo } from '../shared/CampusBrand';

interface PublicNavbarProps {
  activeRoute: AppTopRoute;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (route: AppTopRoute, sub?: string) => void;
  onOpenCollegeSite: (slug: string) => void;
  onEnterDemoSandbox: (role?: 'principal' | 'super_admin' | 'student' | 'faculty' | 'admin') => void;
}

export function PublicNavbar({
  activeRoute,
  isDark,
  onToggleTheme,
  onNavigate,
  onOpenCollegeSite,
  onEnterDemoSandbox,
}: PublicNavbarProps) {
  const [openMenu, setOpenMenu] = useState<'features' | 'solutions' | 'resources' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = (route: AppTopRoute) =>
    `inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
      activeRoute === route
        ? 'bg-[#7C3AED]/25 text-white border border-[#A855F7]/40'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <header
      className="sticky top-0 z-50 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/80 backdrop-blur-xl"
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="mx-auto flex h-[74px] max-w-[1380px] items-center justify-between gap-4 px-5 lg:px-8">
        <button
          onClick={() => onNavigate('home')}
          className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] rounded-xl"
          aria-label="CampusOS Home"
        >
          <CampusLogo subtitle />
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-2">
          <button onClick={() => onNavigate('home')} className={navLinkClass('home')}>
            Home
          </button>

          <div className="relative">
            <button
              onClick={() => onNavigate('features')}
              onMouseEnter={() => setOpenMenu('features')}
              className={navLinkClass('features')}
            >
              Features <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {openMenu === 'features' && (
              <div className="campus-card-glow absolute left-0 top-12 grid w-[560px] grid-cols-2 gap-1 p-3 shadow-2xl">
                {[
                  { title: 'College Website Builder', desc: '25-page branded template engine', action: () => onOpenCollegeSite('srec') },
                  { title: 'Unified ERP Suite', desc: '15 dedicated role-based portals', action: () => onEnterDemoSandbox('principal') },
                  { title: 'Student Lifecycle', desc: 'Profiles, admissions & records', action: () => onEnterDemoSandbox('admin') },
                  { title: 'Faculty Workspace', desc: 'Timetables, classes & leave', action: () => onEnterDemoSandbox('faculty') },
                  { title: 'Smart Attendance', desc: 'Session-safe logs & shortage calc', action: () => onEnterDemoSandbox('faculty') },
                  { title: 'Exams & Results', desc: 'Schedules, marks & transcripts', action: () => onEnterDemoSandbox('student') },
                  { title: 'Admissions & CRM', desc: 'Online forms to admin review', action: () => onOpenCollegeSite('srec') },
                  { title: 'Finance & Fees', desc: 'Fee structure & status tracking', action: () => onEnterDemoSandbox('principal') },
                  { title: 'Campus Intelligence', desc: 'At-risk cohorts & dept analytics', action: () => onEnterDemoSandbox('principal') },
                  { title: 'Role-Aware AI Assistant', desc: 'Anonymized summaries & drafting', action: () => onEnterDemoSandbox('student') },
                ].map((item) => (
                  <button
                    key={item.title}
                    onClick={() => {
                      setOpenMenu(null);
                      item.action();
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#7C3AED]/15"
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{item.desc}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => onNavigate('solutions')}
              onMouseEnter={() => setOpenMenu('solutions')}
              className={navLinkClass('solutions')}
            >
              Solutions <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {openMenu === 'solutions' && (
              <div className="campus-card-glow absolute left-0 top-12 w-64 p-2 shadow-2xl">
                <button
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenCollegeSite('srec');
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-[#7C3AED]/15 transition-colors"
                >
                  <div className="text-sm font-semibold text-[var(--text-primary)]">SREC Demo Campus</div>
                  <div className="text-xs text-[var(--text-muted)]">/campus/srec · Purple Theme</div>
                </button>
                <button
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenCollegeSite('deccan');
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-[#2563EB]/15 transition-colors"
                >
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Deccan Institute</div>
                  <div className="text-xs text-[var(--text-muted)]">/campus/deccan · Blue Theme</div>
                </button>
                <button
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenCollegeSite('kaveri');
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-[#10B981]/15 transition-colors"
                >
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Kaveri Management</div>
                  <div className="text-xs text-[var(--text-muted)]">/campus/kaveri · Green Theme</div>
                </button>
              </div>
            )}
          </div>

          <button onClick={() => onNavigate('pricing')} className={navLinkClass('pricing')}>
            Pricing
          </button>

          <div className="relative">
            <button
              onClick={() => onNavigate('resources')}
              onMouseEnter={() => setOpenMenu('resources')}
              className={navLinkClass('resources')}
            >
              Resources <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {openMenu === 'resources' && (
              <div className="campus-card-glow absolute left-0 top-12 w-60 p-2 shadow-2xl">
                {[
                  { title: 'Guided Walkthrough Demo', action: () => onNavigate('guided_demo') },
                  { title: 'Security & Privacy Docs', action: () => onNavigate('resources') },
                  { title: 'Smart Campus Setup Wizard', action: () => onNavigate('wizard') },
                  { title: 'Find Your College', action: () => onNavigate('auth', 'find_college') },
                  { title: 'Accept Account Invite', action: () => onNavigate('auth', 'accept_invite') },
                ].map((item) => (
                  <button
                    key={item.title}
                    onClick={() => {
                      setOpenMenu(null);
                      item.action();
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] hover:bg-[#7C3AED]/15 hover:text-[var(--text-primary)]"
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={() => onNavigate('about')} className={navLinkClass('about')}>
            About
          </button>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onToggleTheme}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#A855F7] transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => onNavigate('auth', 'login')}
            className="hidden sm:inline-flex items-center rounded-xl border border-[#A855F7]/45 bg-[var(--bg-surface-glass)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[#A855F7] whitespace-nowrap shrink-0 transition-colors"
          >
            Login
          </button>
          <button
            onClick={() => onNavigate('wizard')}
            className="campus-btn-primary hidden sm:inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Get Started <ArrowRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-card)] text-[var(--text-primary)]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-card)] bg-[var(--bg-surface)] p-4 lg:hidden">
          <div className="grid gap-2">
            {(['home', 'features', 'solutions', 'pricing', 'resources', 'about'] as AppTopRoute[]).map((route) => (
              <button
                key={route}
                onClick={() => {
                  onNavigate(route);
                  setMobileOpen(false);
                }}
                className="rounded-xl px-4 py-2.5 text-left text-sm font-medium capitalize text-[var(--text-primary)] hover:bg-[#7C3AED]/15"
              >
                {route}
              </button>
            ))}
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  onNavigate('auth', 'login');
                  setMobileOpen(false);
                }}
                className="campus-btn-secondary flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold"
              >
                Login
              </button>
              <button
                onClick={() => {
                  onNavigate('wizard');
                  setMobileOpen(false);
                }}
                className="campus-btn-primary flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold"
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
