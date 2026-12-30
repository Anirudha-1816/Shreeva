import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { settingsApi } from '../../api';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { ProfileAvatar } from '../../Components/ProfileAvatar';
import { InstallMenuItem } from '../../pwa/InstallMenuItem.jsx';

const ICONS = {
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
  tasks: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8 12 2.5 2.5L16 9M8 7h8M8 17h3" /></>,
  dayPlanning: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18m-13 4h3m-3 3h7" /></>,
  habits: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="m15 9 4-4" /></>,
  finance: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v5c0 1.7 3.6 3 8 3 1.5 0 2.9-.2 4.1-.5M4 11v5c0 1.7 3.6 3 8 3 1.8 0 3.4-.3 4.6-.7" /><path d="M20 14v6m-3-3h6" /></>,
  fitness: <><path d="m6.5 6.5 11 11M4 9l5-5M15 20l5-5M3 7l4-4M17 21l4-4" /><path d="m7 17 10-10" /></>,
  food: <><path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-6 8-16Z" /><path d="M4 21c3-6 7-9 13-13" /></>,
  sleep: <><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" /><path d="M16 3v4m-2-2h4" /></>,
  smoking: <><circle cx="11" cy="12" r="8" /><path d="m5.5 6.5 11 11M19 11c1.4 0 2 1 2 2.5S20.5 16 19 16" /></>,
  journal: <><path d="M5 4h13a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z" /><path d="M5 4v14a2 2 0 0 0 2 2M9 8h7M9 12h7" /></>,
  notes: <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h8M8 16h8" /></>,
  goals: <><path d="M5 21V4" /><path d="M5 4c5-3 9 3 14 0v11c-5 3-9-3-14 0" /></>,
  quests: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></>,
  reviews: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5h6M8 11h8m-8 4h5" /><path d="m15 18 1.5 1.5L20 16" /></>,
  leaderboard: <><path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 7H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1)" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  close: <><path d="m18 6-12 12M6 6l12 12" /></>,
  collapse: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m6-11-2 3 2 3" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
};

function Icon({ name, size = 17 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  );
}

const NAV_GROUPS = [
  {
    key: 'home',
    label: 'Home',
    modules: [{ key: 'dashboard', label: 'Dashboard', icon: 'home', path: '/app/dashboard' }],
  },
  {
    key: 'track',
    label: 'Track',
    modules: [
      { key: 'tasks', label: 'Tasks', icon: 'tasks', path: '/app/tasks' },
      { key: 'habits', label: 'Habits', icon: 'habits', path: '/app/habits' },
      { key: 'finance', label: 'Finance', icon: 'finance', path: '/app/finance' },
      { key: 'fitness', label: 'Fitness', icon: 'fitness', path: '/app/fitness' },
      { key: 'food', label: 'Nutrition', icon: 'food', path: '/app/food' },
      { key: 'sleep', label: 'Sleep', icon: 'sleep', path: '/app/sleep' },
      { key: 'smoking', label: 'Smoking', icon: 'smoking', path: '/app/smoking' },
    ],
  },
  {
    key: 'plan',
    label: 'Plan',
    modules: [
      { key: 'dayPlanning', label: 'Manage Your Day', icon: 'dayPlanning', path: '/app/day-planning' },
      { key: 'goals', label: 'Goals', icon: 'goals', path: '/app/goals' },
      { key: 'quests', label: 'Quests', icon: 'quests', path: '/app/quests' },
    ],
  },
  {
    key: 'reflect',
    label: 'Reflect',
    modules: [
      { key: 'journal', label: 'Journal', icon: 'journal', path: '/app/journal' },
      { key: 'notes', label: 'Notes', icon: 'notes', path: '/app/notes' },
      { key: 'reviews', label: 'Reviews', icon: 'reviews', path: '/app/reviews' },
      { key: 'leaderboard', label: 'Leaderboard', icon: 'leaderboard', path: '/app/leaderboard' },
    ],
  },
];

const SETTINGS_MODULE = {
  key: 'settings',
  label: 'Settings',
  icon: 'settings',
  path: '/app/settings',
};

function getModuleSettings(settings, key) {
  return settings?.enabledModules?.find((setting) => setting.moduleKey === key);
}

function moduleIsEnabled(settings, key) {
  return getModuleSettings(settings, key)?.enabled !== false;
}

export default function DashboardLayout() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const { user, loading, logout } = useAuth();
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
    enabled: !loading && !!user,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [confirmLogout, setConfirmLogout] = useState(false);

  // Purpose: close the drawer on Android Back before navigation can leave the page.
  useEffect(() => {
    const handlePopState = () => setSidebarOpen(false);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Purpose: remove the drawer history marker and close the mobile drawer.
  const closeSidebar = () => {
    if (window.history.state?.sheevaDrawer) {
      window.history.replaceState({}, '', window.location.href);
    }
    setSidebarOpen(false);
  };

  // Purpose: make Android Back close the drawer instead of navigating away first.
  const openSidebar = () => {
    if (!window.history.state?.sheevaDrawer) {
      window.history.pushState({ ...window.history.state, sheevaDrawer: true }, '', window.location.href);
    }
    setSidebarOpen(true);
  };
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      setConfirmLogout(false);
      setSidebarOpen(false);
    },
  });

  const modules = NAV_GROUPS.flatMap((group) => group.modules);
  const currentModule = [...modules, SETTINGS_MODULE].find((module) => module.path === location.pathname);

  if (loading) {
    return (
      <div className="app-shell flex min-h-[100dvh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="app-shell min-h-[100dvh]" data-sidebar-collapsed={sidebarCollapsed}>
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <aside
        className={`app-sidebar fixed left-0 top-0 z-50 flex h-dvh -translate-x-full flex-col border-r border-[var(--color-line)] bg-[var(--color-surface)] lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : ''
        }`}
        aria-label="Main navigation"
      >
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="sidebar-brand mb-5 flex h-9 items-center justify-between gap-2 px-1">
            <NavLink
              to="/app/dashboard"
              className="sidebar-brand flex min-w-0 items-center gap-2 text-sm font-bold tracking-tight text-white no-underline"
              onClick={closeSidebar}
              aria-label="Shreeva home"
            >
              <img
                src="/icons/apple-touch-icon.png"
                alt=""
                aria-hidden="true"
                className="h-7 w-7 shrink-0 object-contain"
              />
              <span className="sidebar-brand-word">Shreeva</span>
            </NavLink>

          </div>

          <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto" aria-label="Modules">
            {NAV_GROUPS.map((group) => {
              const enabledModules = group.modules.filter((module) => moduleIsEnabled(settings, module.key));
              if (!enabledModules.length) return null;
              const isGroupCollapsed = collapsedGroups[group.key] === true;

              return (
                <section key={group.key} aria-label={group.label}>
                  <button
                    type="button"
                    className="sidebar-group-title"
                    onClick={() => setCollapsedGroups((groups) => ({ ...groups, [group.key]: !groups[group.key] }))}
                    aria-label={`Toggle ${group.label} navigation group`}
                    aria-expanded={!isGroupCollapsed}
                    title={sidebarCollapsed ? group.label : undefined}
                  >
                    <span className="sidebar-label">{group.label}</span>
                    <span className={`sidebar-group-chevron ${isGroupCollapsed ? 'is-collapsed' : ''}`}>
                      <Icon name="chevron" size={14} />
                    </span>
                  </button>
                  <div className={`sidebar-group-content ${isGroupCollapsed ? 'is-collapsed' : ''}`}>
                    <div className="sidebar-group-items space-y-0.5 pt-0.5">
                      {enabledModules.map((module) => (
                        <NavLink
                          key={module.key}
                          to={module.path}
                          end
                          className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}
                          onClick={closeSidebar}
                          title={sidebarCollapsed ? module.label : undefined}
                        >
                          <span className="sidebar-icon"><Icon name={module.icon} /></span>
                          <span className="sidebar-label">{module.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-[var(--color-line)] pt-3">
            {moduleIsEnabled(settings, SETTINGS_MODULE.key) && (
              <NavLink
                to={SETTINGS_MODULE.path}
                end
                className={({ isActive }) => `sidebar-link mb-2 ${isActive ? 'is-active' : ''}`}
                onClick={closeSidebar}
                title={sidebarCollapsed ? SETTINGS_MODULE.label : undefined}
              >
                <span className="sidebar-icon"><Icon name={SETTINGS_MODULE.icon} /></span>
                <span className="sidebar-label">{SETTINGS_MODULE.label}</span>
              </NavLink>
            )}
            <div className="mb-2 flex min-w-0 items-center gap-2 px-1">
              <ProfileAvatar user={user} className="h-8 w-8 text-xs" />
              <div className="sidebar-user-copy min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-white">{user?.fullName}</p>
                <p className="truncate text-[11px] text-[var(--color-muted)]">{user?.email}</p>
              </div>
            </div>
            <InstallMenuItem
              className="sidebar-link mb-1 w-full cursor-pointer border-0 bg-transparent text-left"
            />
            <button
              type="button"
              onClick={() => {
                logoutMutation.reset();
                setConfirmLogout(true);
              }}
              className="sidebar-link sidebar-footer-action w-full cursor-pointer border-0 bg-transparent text-left hover:text-[var(--color-danger)]"
              title={sidebarCollapsed ? 'Sign Out' : undefined}
            >
              <span className="sidebar-icon"><Icon name="logout" /></span>
              <span className="sidebar-label">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main min-h-screen">
        <header className="app-topbar">
          <div className="hidden min-w-0 items-center lg:flex">
            <button
              type="button"
              className="app-sidebar-button mr-2"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Icon name="collapse" />
            </button>
            <div className="app-topbar-page">
              {currentModule && <Icon name={currentModule.icon} size={16} />}
              <span className="truncate">{currentModule?.label || 'Shreeva'}</span>
              <span className="app-topbar-private"><span aria-hidden="true">·</span> Private</span>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-xs text-[var(--color-muted)] lg:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" />
            Personal workspace
          </div>

          <div className="flex w-full items-center justify-between lg:hidden">
            <button
              type="button"
              className="app-sidebar-button"
              onClick={openSidebar}
              aria-label="Open menu"
            >
              <Icon name="menu" />
            </button>
            <NavLink to="/app/dashboard" className="text-sm font-bold tracking-tight text-white no-underline">
              Shreeva
            </NavLink>
            <span className="w-[30px]" aria-hidden="true" />
          </div>
        </header>

        <div className="app-content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -3 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: 'easeOut' }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
        {logoutMutation.error && (
          <p role="alert" className="px-4 pb-4 text-sm text-[var(--color-danger)]">
            {logoutMutation.error.response?.data?.message || 'Could not sign out. Please try again.'}
          </p>
        )}
      </main>

      <ConfirmModal
        isOpen={confirmLogout}
        title="Sign out?"
        message="Are you sure you want to sign out?"
        confirmText="Sign Out"
        loadingText="Signing out..."
        onConfirm={() => logoutMutation.mutate()}
        onCancel={() => setConfirmLogout(false)}
        loading={logoutMutation.isPending}
      />
    </div>
  );
}
