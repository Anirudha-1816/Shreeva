import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { settingsApi } from '../../api';
import { ConfirmModal } from '../../Components/ConfirmModal';

const MODULES = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊', path: '/app/dashboard' },
  { key: 'tasks', label: 'Tasks', icon: '✅', path: '/app/tasks' },
  { key: 'habits', label: 'Habits', icon: '🎯', path: '/app/habits' },
  { key: 'finance', label: 'Finance', icon: '💰', path: '/app/finance' },
  { key: 'fitness', label: 'Fitness', icon: '💪', path: '/app/fitness' },
  { key: 'food', label: 'Nutrition', icon: '🍎', path: '/app/food' },
  { key: 'sleep', label: 'Sleep', icon: '😴', path: '/app/sleep' },
  { key: 'smoking', label: 'Smoking', icon: '🚬', path: '/app/smoking' },
  { key: 'journal', label: 'Journal', icon: '📓', path: '/app/journal' },
  { key: 'notes', label: 'Notes', icon: '📝', path: '/app/notes' },
  { key: 'goals', label: 'Goals', icon: '🏆', path: '/app/goals' },
  { key: 'quests', label: 'Quests', icon: '⚔️', path: '/app/quests' },
  { key: 'reviews', label: 'Reviews', icon: '📋', path: '/app/reviews' },
  { key: 'leaderboard', label: 'Leaderboard', icon: '🏅', path: '/app/leaderboard' },
  { key: 'settings', label: 'Settings', icon: '⚙️', path: '/app/settings' },
];

export default function DashboardLayout() {
  const queryClient = useQueryClient();
  const { user, loading, logout } = useAuth();
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
    enabled: !loading && !!user,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      setConfirmLogout(false);
      setSidebarOpen(false);
    },
  });

  // Filter modules based on user settings
  const enabledModules = MODULES.filter(m => {
    const moduleSetting = settings?.enabledModules?.find(s => s.moduleKey === m.key);
    return moduleSetting?.enabled !== false;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-ink)] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-ink)]">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen w-64 bg-[var(--color-surface)] border-r border-[var(--color-line)] transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Main navigation"
      >
        <div className="flex flex-col h-full p-4">
          {/* Logo */}
          <NavLink
            to="/app/dashboard"
            className="mb-8 flex items-center gap-2 text-xl font-bold font-display text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="text-[var(--color-accent)]">SHEEVA</span>
          </NavLink>

          {/* Navigation */}
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto" aria-label="Modules">
            {enabledModules.map((module) => (
              <NavLink
                key={module.key}
                to={module.path}
                className={({ isActive }) => `
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all
                  ${isActive
                    ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-surface-2)]'
                  }
                `}
                onClick={() => setSidebarOpen(false)}
              >
                <span aria-hidden="true" className="text-lg">{module.icon}</span>
                {module.label}
              </NavLink>
            ))}
          </nav>

          {/* User section */}
          <div className="border-t border-[var(--color-line)] pt-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-[var(--color-accent)]/20 flex items-center justify-center">
                <span className="text-sm font-semibold text-[var(--color-accent)]">
                  {user?.fullName?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{user?.fullName}</p>
                <p className="text-xs text-[var(--color-muted)] truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={() => {
                logoutMutation.reset();
                setConfirmLogout(true);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition-all"
            >
              <span aria-hidden="true">🚪</span>
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:pl-64 min-h-screen">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[var(--color-surface)] border-b border-[var(--color-line)]">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-[var(--color-surface-2)] text-[var(--color-muted)]"
              aria-label="Open menu"
            >
              ☰
            </button>
            <span className="font-bold font-display text-white">SHEEVA</span>
            <div className="w-8" /> {/* spacer */}
          </div>
        </header>

        <div className="p-4 md:p-6 lg:p-8">
          <Outlet />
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
        onConfirm={() => logoutMutation.mutate()}
        onCancel={() => setConfirmLogout(false)}
        loading={logoutMutation.isPending}
      />
    </div>
  );
}