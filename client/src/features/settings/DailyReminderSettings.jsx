import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pushReminderApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';

const isPushSupported = () => (
  typeof window !== 'undefined'
  && 'Notification' in window
  && 'PushManager' in window
  && 'serviceWorker' in navigator
);

const decodeVapidKey = (key) => {
  const paddedKey = key.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = window.atob(paddedKey + '='.repeat((4 - (paddedKey.length % 4)) % 4));
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
};

export default function DailyReminderSettings() {
  const queryClient = useQueryClient();
  const [permissionError, setPermissionError] = useState('');
  const [requestingPermission, setRequestingPermission] = useState(false);
  const supported = isPushSupported();
  const configurationQuery = useQuery({
    queryKey: ['push-reminder-configuration'],
    queryFn: () => pushReminderApi.getConfiguration(),
  });
  const statusQuery = useQuery({
    queryKey: ['push-reminder-subscription'],
    queryFn: () => pushReminderApi.getSubscriptionStatus(),
    enabled: Boolean(configurationQuery.data?.enabled),
  });

  const subscribeMutation = useMutation({
    mutationFn: async () => {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(configurationQuery.data.publicKey),
        });
      }
      await pushReminderApi.saveSubscription(subscription.toJSON());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['push-reminder-subscription'] }),
  });

  const unsubscribeMutation = useMutation({
    mutationFn: async () => {
      if (!supported) throw new Error('Push notifications are not supported by this browser.');
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      await pushReminderApi.removeSubscription(subscription?.endpoint);
      if (subscription) await subscription.unsubscribe();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['push-reminder-subscription'] }),
  });

  const active = Boolean(statusQuery.data?.subscribed);
  const pending = requestingPermission || subscribeMutation.isPending || unsubscribeMutation.isPending;
  const error = subscribeMutation.error || unsubscribeMutation.error;

  const enableReminders = async () => {
    setPermissionError('');
    if (!supported) {
      setPermissionError('Push notifications are not supported by this browser.');
      return;
    }
    if (!configurationQuery.data?.enabled || !configurationQuery.data.publicKey) {
      setPermissionError('Daily reminders are not available right now.');
      return;
    }

    setRequestingPermission(true);
    try {
      let permission = Notification.permission;
      if (permission === 'default') {
        try {
          permission = await Notification.requestPermission();
        } catch (requestError) {
          setPermissionError(
            requestError instanceof Error
              ? requestError.message
              : 'Could not request notification permission.'
          );
          return;
        }
      }
      if (permission !== 'granted') {
        setPermissionError('Notifications are blocked. Allow them in your browser settings to enable reminders.');
        return;
      }
      subscribeMutation.mutate();
    } finally {
      setRequestingPermission(false);
    }
  };

  return (
    <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Daily login reminder</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Get one reminder each day !
          </p>
          {!supported && (
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Push notifications are not supported by this browser.
            </p>
          )}
          {supported && Notification.permission === 'denied' && !active && (
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Notifications are blocked in browser settings. Change that setting before enabling reminders.
            </p>
          )}
          {(permissionError || error) && (
            <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
              {permissionError || (error.response
                ? getApiErrorMessage(error, 'Could not update daily reminders.')
                : error.message)}
            </p>
          )}
          {configurationQuery.error && (
            <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(configurationQuery.error, 'Could not check notification availability.')}
            </p>
          )}
          {statusQuery.error && (
            <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(statusQuery.error, 'Could not load reminder status.')}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant={active ? 'secondary' : 'primary'}
          pending={pending}
          pendingText={requestingPermission ? 'Checking permission…' : 'Saving…'}
          disabled={
            !supported
            || pending
            || configurationQuery.isPending
            || statusQuery.isPending
            || !configurationQuery.data?.enabled
          }
          onClick={() => {
            subscribeMutation.reset();
            unsubscribeMutation.reset();
            setPermissionError('');
            if (active) unsubscribeMutation.mutate();
            else enableReminders();
          }}
        >
          {active ? 'Turn off reminders' : 'Enable daily reminders'}
        </Button>
      </div>
      {configurationQuery.data && !configurationQuery.data.enabled && (
        <p className="mt-3 text-sm text-[var(--color-muted)]">
          Daily reminders are not configured on this server yet.
        </p>
      )}
    </section>
  );
}
