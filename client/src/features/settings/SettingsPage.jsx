import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const { data: settings, isPending, error, refetch } = useQuery({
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
      window.location.assign('/login');
    },
  });

  if (isPending) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" /></div>;
  if (error || !settings) return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not load settings.')} <button className="underline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <header>
        <h1 className="text-2xl font-bold font-display text-white">Settings</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">Manage your account and preferences</p>
      </header>

      {(toggleModuleMutation.error || updateSettingsMutation.error || deleteAccountMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(toggleModuleMutation.error || updateSettingsMutation.error || deleteAccountMutation.error).response?.data?.message || 'Could not save your settings'}
        </p>
      )}

      <Card className="p-6">
        <h3 className="font-bold text-white mb-4 uppercase tracking-widest text-sm">Enabled Modules</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {settings.enabledModules?.map((m) => (
            <label key={m.moduleKey} className="flex items-center justify-between p-3 bg-[var(--color-surface-2)] rounded-lg cursor-pointer hover:bg-white/5 transition-colors">
              <span className="text-sm font-medium text-white capitalize">{m.moduleKey}</span>
              <input
                type="checkbox"
                checked={m.enabled}
                onChange={(e) => toggleModuleMutation.mutate({ module: m.moduleKey, enabled: e.target.checked })}
                className="w-5 h-5 accent-[var(--color-accent)]"
              />
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="font-bold text-white mb-4 uppercase tracking-widest text-sm">General Preferences</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Currency</label>
            <select
              value={settings.currency}
              onChange={(e) => updateSettingsMutation.mutate({ currency: e.target.value })}
              className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <label className="flex items-center justify-between p-3 bg-[var(--color-surface-2)] rounded-lg cursor-pointer">
            <span className="text-sm font-medium text-white">Leaderboard Visibility</span>
            <input
              type="checkbox"
              checked={settings.leaderboardVisibility}
              onChange={(e) => updateSettingsMutation.mutate({ leaderboardVisibility: e.target.checked })}
              className="w-5 h-5 accent-[var(--color-accent)]"
            />
          </label>
        </div>
      </Card>

      <Card className="p-6 border-[var(--color-danger)]/20">
        <h3 className="font-bold text-[var(--color-danger)] mb-4 uppercase tracking-widest text-sm">Danger Zone</h3>
        <p className="text-sm text-[var(--color-muted)] mb-4">Deleting your account will permanently remove all your data, progress, and achievements.</p>
        <Button variant="danger" size="sm" disabled={deleteAccountMutation.isPending} onClick={() => setConfirmDelete(true)}>
          {deleteAccountMutation.isPending ? 'Deleting...' : 'Delete Account'}
        </Button>
      </Card>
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