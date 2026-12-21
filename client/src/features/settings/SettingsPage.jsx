import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '../../api';
import { setAccessToken } from '../../api/axios';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { InstallMenuItem } from '../../pwa/InstallMenuItem.jsx';
import { useTheme } from '../../hooks/useTheme';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
  });

  const toggleModuleMutation = useMutation({
    mutationFn: ({ module, enabled }) => settingsApi.toggleModule(module, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  });
  const updateSettingsMutation = useMutation({
    mutationFn: settingsApi.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const deleteAccountMutation = useMutation({
    mutationFn: settingsApi.deleteAccount,
    onSuccess: () => {
      queryClient.clear();
      setAccessToken(null);
      window.location.assign('/login');
    },
  });

  if (settingsQuery.isPending) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent" /></div>;
  }
  if (settingsQuery.error || !settingsQuery.data) {
    return (
      <div className="text-center py-8 text-[var(--color-danger)]">
        {getApiErrorMessage(settingsQuery.error, 'Could not load settings.')}{' '}
        <button type="button" className="underline" onClick={() => settingsQuery.refetch()}>Retry</button>
      </div>
    );
  }

  const settings = settingsQuery.data;
  const mutationError = toggleModuleMutation.error || updateSettingsMutation.error || deleteAccountMutation.error;
  return (
    <div className="mx-auto max-w-[800px] space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Settings</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Manage your account and preferences</p>
      </header>

      {mutationError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(mutationError, 'Could not save your settings')}
        </p>
      )}

      <section className="overflow-hidden rounded-[var(--radius-popover)] border border-[var(--color-line)]">
        <div className="border-b border-[var(--color-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Enabled modules</h2>
        </div>
        <div className="divide-y divide-[var(--color-line)]">
          {settings.enabledModules?.map((module) => (
            <label key={module.moduleKey} className="flex min-h-[46px] cursor-pointer items-center justify-between gap-4 px-4 py-2 hover:bg-[var(--color-hover)]">
              <span className="min-w-0 flex-1 break-words text-sm capitalize text-[var(--color-text)]">{module.moduleKey}</span>
              <input
                type="checkbox"
                checked={module.enabled}
                disabled={toggleModuleMutation.isPending}
                onChange={(event) => toggleModuleMutation.mutate({ module: module.moduleKey, enabled: event.target.checked })}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
            </label>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-[var(--radius-popover)] border border-[var(--color-line)]">
        <div className="border-b border-[var(--color-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">General preferences</h2>
        </div>
        <dl className="divide-y divide-[var(--color-line)]">
          <div className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-sm text-[var(--color-muted)]">
              <label htmlFor="leaderboard-visibility" className="cursor-pointer">Leaderboard visibility</label>
            </dt>
            <dd className="flex justify-end">
              <input
                id="leaderboard-visibility"
                type="checkbox"
                checked={settings.leaderboardVisibility}
                disabled={updateSettingsMutation.isPending}
                onChange={(event) => updateSettingsMutation.mutate({ leaderboardVisibility: event.target.checked })}
                className="h-6 w-6 accent-[var(--color-accent)]"
              />
            </dd>
          </div>
          <div className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[180px_1fr]">
            <dt id="theme-setting-label" className="text-sm text-[var(--color-muted)]">Appearance</dt>
            <dd className="flex items-center justify-end gap-3">
              <span id="theme-setting-value" className="text-sm text-[var(--color-text)]">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
              <button
                id="theme-toggle"
                type="button"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-labelledby="theme-setting-label"
                aria-describedby="theme-setting-value"
                onClick={toggleTheme}
                className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
                  theme === 'dark'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0.5 h-5 w-5 rounded-full shadow transition-transform duration-200 ${
                    theme === 'dark'
                      ? 'translate-x-5 bg-white'
                      : 'translate-x-0 bg-[var(--color-text)]'
                  }`}
                />
              </button>
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">App installation</h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Install Shreeva for a cleaner app experience.
        </p>
        <InstallMenuItem
          className="mt-3 min-h-11 rounded-[var(--radius-control)] border border-[var(--color-line)] px-4 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-hover)]"
        />
      </section>

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-danger)]/30 p-4">
        <h2 className="text-sm font-semibold text-[var(--color-danger)]">Danger zone</h2>
        <p className="mt-2 max-w-xl text-sm text-[var(--color-muted)]">
          Deleting your account permanently removes all data, progress, and achievements.
        </p>
        <Button
          type="button"
          variant="danger"
          size="sm"
          className="mt-4 w-full sm:w-auto"
          disabled={deleteAccountMutation.isPending}
          onClick={() => setConfirmDelete(true)}
        >
          Delete account
        </Button>
      </section>

      <ConfirmModal
        isOpen={confirmDelete}
        title="Delete your account?"
        message="All your data, progress, and achievements will be permanently removed."
        confirmText="Delete Account"
        onConfirm={() => deleteAccountMutation.mutate()}
        onCancel={() => setConfirmDelete(false)}
        loading={deleteAccountMutation.isPending}
      />
    </div>
  );
}
