import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, settingsApi } from '../../api';
import { setAccessToken } from '../../api/axios';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import { ProfileAvatar } from '../../Components/ProfileAvatar';
import { useDialogFocus } from '../../Components/useDialogFocus';
import { InstallMenuItem } from '../../pwa/InstallMenuItem.jsx';
import DailyReminderSettings from './DailyReminderSettings.jsx';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../../hooks/useTheme';

function PreferencesModal({ settings, onClose, onModuleToggle, togglePending }) {
  const dialogRef = useDialogFocus(true, onClose);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="preferences-modal-title"
        tabIndex={-1}
        className="flex max-h-[min(90dvh,800px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] px-5 py-4 sm:px-6">
          <div>
            <h2 id="preferences-modal-title" className="text-xl font-semibold text-[var(--color-text)]">Enabled modules</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Choose which modules appear in your navigation.</p>
          </div>
          <button
            type="button"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
            onClick={onClose}
            aria-label="Close account preferences"
          >
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          <section className="overflow-hidden rounded-xl border border-[var(--color-line)]">
            <div className="border-b border-[var(--color-line)] px-4 py-3">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">Enabled modules</h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">Turning a module off hides it from your navigation.</p>
            </div>
            <div className="divide-y divide-[var(--color-line)]">
              {settings.enabledModules?.map((module) => (
                <label key={module.moduleKey} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 px-4 py-2 hover:bg-[var(--color-hover)]">
                  <span className="min-w-0 flex-1 break-words text-sm capitalize text-[var(--color-text)]">{module.moduleKey === 'dayPlanning' ? 'Manage Your Day' : module.moduleKey}</span>
                  <input
                    type="checkbox"
                    checked={module.enabled}
                    disabled={togglePending}
                    onChange={(event) => onModuleToggle(module, event.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
        <footer className="flex justify-end border-t border-[var(--color-line)] px-5 py-4 sm:px-6">
          <Button type="button" variant="secondary" onClick={onClose}>Done</Button>
        </footer>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [pendingModule, setPendingModule] = useState(null);
  const [profilePhotoLoadError, setProfilePhotoLoadError] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
  });

  const toggleModuleMutation = useMutation({
    mutationFn: ({ module, enabled }) => settingsApi.toggleModule(module, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      setPendingModule(null);
    },
  });
  const updateSettingsMutation = useMutation({
    mutationFn: settingsApi.updateSettings,
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ['settings'] });
      const previousSettings = queryClient.getQueryData(['settings']);
      queryClient.setQueryData(['settings'], (current) => ({ ...current, ...changes }));
      return { previousSettings };
    },
    onError: (_error, _changes, context) => {
      if (context?.previousSettings) queryClient.setQueryData(['settings'], context.previousSettings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  });
  const uploadPhotoMutation = useMutation({
    mutationFn: authApi.uploadProfilePhoto,
    onSuccess: (profilePhoto) => {
      updateUser({ profilePhoto });
      setProfilePhotoLoadError(false);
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
    return <QueryLoading label="Loading settings" onRetry={() => settingsQuery.refetch()} />;
  }
  if (settingsQuery.error || !settingsQuery.data) {
    return (
      <div className="py-8 text-center text-[var(--color-danger)]">
        {getApiErrorMessage(settingsQuery.error, 'Could not load settings.')}{' '}
        <button type="button" className="underline" onClick={() => settingsQuery.refetch()}>Retry</button>
      </div>
    );
  }

  const settings = settingsQuery.data;
  const settingsForPreferences = {
    ...settings,
    enabledModules: settings.enabledModules?.some((module) => module.moduleKey === 'dayPlanning')
      ? settings.enabledModules
      : [...(settings.enabledModules || []), { moduleKey: 'dayPlanning', enabled: true }],
  };
  const moduleBeingChanged = pendingModule?.module;
  const moduleChangeError = toggleModuleMutation.error
    ? getApiErrorMessage(toggleModuleMutation.error, 'Could not update this module.')
    : '';

  return (
    <div className="mx-auto max-w-[800px] space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Settings</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Manage your account and preferences</p>
      </header>

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">Profile</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <ProfileAvatar
            user={user}
            className="h-16 w-16 text-lg"
            onLoadError={() => setProfilePhotoLoadError(true)}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-[var(--color-text)]">{user?.fullName}</p>
            <p className="truncate text-sm text-[var(--color-muted)]">{user?.email}</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Choose a profile photo"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) uploadPhotoMutation.mutate(file);
              event.target.value = '';
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            pending={uploadPhotoMutation.isPending}
            pendingText="Uploading…"
            disabled={uploadPhotoMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
          >
            {user?.profilePhoto ? 'Change photo' : 'Upload photo'}
          </Button>
        </div>
        {uploadPhotoMutation.error && (
          <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">
            {getApiErrorMessage(uploadPhotoMutation.error, 'Could not upload your profile photo.')}
          </p>
        )}
        {profilePhotoLoadError && (
          <p role="status" className="mt-3 text-sm text-[var(--color-muted)]">
            Your profile photo could not be loaded. You can upload it again to replace it.
          </p>
        )}
      </section>

      <section className="overflow-hidden rounded-[var(--radius-popover)] border border-[var(--color-line)]">
        <div className="border-b border-[var(--color-line)] px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">General preferences</h2>
        </div>
        {updateSettingsMutation.error && (
          <p role="alert" className="px-4 pt-3 text-sm text-[var(--color-danger)] sm:px-5">
            {getApiErrorMessage(updateSettingsMutation.error, 'Could not save your preference.')}
          </p>
        )}
        <dl className="divide-y divide-[var(--color-line)]">
          <div className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:px-5">
            <dt>
              <label htmlFor="leaderboard-visibility" className="cursor-pointer text-sm text-[var(--color-text)]">Leaderboard visibility</label>
              <p className="mt-1 text-xs text-[var(--color-muted)]">Allow your profile to appear on the leaderboard.</p>
            </dt>
            <dd className="flex justify-end">
              <input
                id="leaderboard-visibility"
                type="checkbox"
                checked={settings.leaderboardVisibility}
                disabled={updateSettingsMutation.isPending}
                onChange={(event) => updateSettingsMutation.mutate({ leaderboardVisibility: event.target.checked })}
                className="h-5 w-5 accent-[var(--color-accent)]"
              />
            </dd>
          </div>
          <div className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:px-5">
            <dt>
              <span id="theme-setting-label" className="text-sm text-[var(--color-text)]">Appearance</span>
              <p id="theme-setting-value" className="mt-1 text-xs text-[var(--color-muted)]">{theme === 'dark' ? 'Dark theme' : 'Light theme'}</p>
            </dt>
            <dd>
              <button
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
                    theme === 'dark' ? 'translate-x-5 bg-white' : 'translate-x-0 bg-[var(--color-text)]'
                  }`}
                />
              </button>
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Enabled modules</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Manage which modules appear in your navigation.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setPreferencesOpen(true);
          }}
        >
          Manage modules
        </Button>
      </section>

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">App installation</h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">Install Shreeva for a cleaner app experience.</p>
        <InstallMenuItem
          showFallback
          className="mt-3 min-h-11 rounded-[var(--radius-control)] border border-[var(--color-line)] px-4 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-hover)]"
        />
      </section>

      <DailyReminderSettings />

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
          onClick={() => {
            deleteAccountMutation.reset();
            setConfirmDelete(true);
          }}
        >
          Delete account
        </Button>
      </section>

      {preferencesOpen && (
        <PreferencesModal
          settings={settingsForPreferences}
          onClose={() => setPreferencesOpen(false)}
          onModuleToggle={(module, enabled) => {
            toggleModuleMutation.reset();
            setPendingModule({ module: module.moduleKey, enabled });
          }}
          togglePending={toggleModuleMutation.isPending}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(pendingModule)}
        title={`${pendingModule?.enabled ? 'Enable' : 'Disable'} ${moduleBeingChanged || 'module'}?`}
        message={pendingModule?.enabled
          ? 'This module will be added to your navigation.'
          : 'This module will be hidden from your navigation. Your saved data will not be deleted.'}
        confirmText={pendingModule?.enabled ? 'Enable module' : 'Disable module'}
        confirmVariant={pendingModule?.enabled ? 'primary' : 'danger'}
        error={moduleChangeError}
        onConfirm={() => {
          toggleModuleMutation.mutate({
            module: moduleBeingChanged,
            enabled: pendingModule?.enabled,
          });
        }}
        onCancel={() => {
          toggleModuleMutation.reset();
          setPendingModule(null);
        }}
        loading={toggleModuleMutation.isPending}
        loadingText="Updating..."
      />

      <ConfirmModal
        isOpen={confirmDelete}
        title="Delete your account?"
        message="All your data, progress, and achievements will be permanently removed. This action cannot be undone."
        confirmText="Delete Account"
        loadingText="Deleting..."
        error={deleteAccountMutation.error
          ? getApiErrorMessage(deleteAccountMutation.error, 'Could not delete your account.')
          : ''}
        onConfirm={() => deleteAccountMutation.mutate()}
        onCancel={() => setConfirmDelete(false)}
        loading={deleteAccountMutation.isPending}
      />
    </div>
  );
}
