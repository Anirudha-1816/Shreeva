import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { journalApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import {
  CountFooter,
  DetailPanel,
  InlineAddRow,
  NotionTable,
  PropertyList,
  PropertyRow,
  RowMenu,
  SplitNewButton,
  TableHeader,
} from '../../Components/Notion';
import { ProgressButton } from '../../motion/ProgressButton';

const moodEmojis = ['😢', '😕', '😐', '🙂', '😁'];
const moodLabels = ['Terrible', 'Bad', 'Neutral', 'Good', 'Great'];

export default function JournalPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [draft, setDraft] = useState({ title: '', body: '', mood: 4, tags: '' });
  const [entryToDelete, setEntryToDelete] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const entriesQuery = useQuery({
    queryKey: ['journal', 'entries'],
    queryFn: ({ signal }) => journalApi.getEntries({}, { signal }),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['journal'] });
  const createMutation = useMutation({
    mutationFn: (data) => journalApi.createEntry(data),
    onSuccess: invalidate,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => journalApi.updateEntry(id, data),
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => journalApi.deleteEntry(id),
    onSuccess: () => {
      invalidate();
      setEntryToDelete(null);
      setSelectedEntry(null);
    },
  });

  const entries = entriesQuery.data?.entries || [];
  const openCreate = () => {
    setSelectedEntry(null);
    setDraft({ title: '', body: '', mood: 4, tags: '' });
    setErrorMessage('');
    setShowCreate(true);
  };
  const openEntry = (entry) => {
    setSelectedEntry(entry);
    setDraft({
      title: entry.title || '',
      body: entry.body || '',
      mood: entry.mood || 4,
      tags: (entry.tags || []).join(', '),
    });
    setErrorMessage('');
    setShowCreate(false);
  };
  const closePanel = () => {
    setShowCreate(false);
    setSelectedEntry(null);
  };
  const saveEntry = async (event) => {
    event.preventDefault();
    if (!draft.body.trim()) {
      setErrorMessage('Write a reflection before saving.');
      return;
    }
    const tags = draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    try {
      const payload = {
        title: draft.title,
        body: draft.body,
        mood: Number(draft.mood),
        moodLabel: moodLabels[Number(draft.mood) - 1],
        tags,
      };
      if (selectedEntry) {
        await updateMutation.mutateAsync({ id: selectedEntry._id, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      closePanel();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not save the journal entry.'));
    }
  };

  if (entriesQuery.isPending) {
    return <QueryLoading label="Loading journal entries" onRetry={() => entriesQuery.refetch()} />;
  }

  const panelOpen = showCreate || Boolean(selectedEntry);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Journal & Diary</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Reflect on your day and track your mood</p>
        </div>
        <SplitNewButton
          label="New"
          onClick={openCreate}
          options={[{ label: 'New journal entry', onSelect: openCreate }]}
        />
      </header>

      {entriesQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(entriesQuery.error, 'Could not load journal entries.')}{' '}
          <button type="button" className="underline" onClick={() => entriesQuery.refetch()}>Retry</button>
        </p>
      )}

      {entries.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
          No journal entries
        </div>
      ) : (
        <>
          <div className="space-y-2 sm:hidden">
            {entries.map((entry) => (
              <article key={entry._id} className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--color-line)]">
                <div className="flex items-start gap-3 p-3">
                  <button type="button" onClick={() => openEntry(entry)} className="min-w-0 flex-1 text-left">
                    <span className="block break-words font-medium text-[var(--color-text)]">
                      {entry.title || 'Untitled reflection'}
                    </span>
                    <span className="mt-1 block text-xs text-[var(--color-muted)]">
                      {moodEmojis[(entry.mood || 4) - 1]} {entry.moodLabel || moodLabels[(entry.mood || 4) - 1]}
                      {' · '}{entry.date ? new Date(entry.date).toLocaleDateString() : '—'}
                    </span>
                  </button>
                  <RowMenu label={`Actions for ${entry.title || 'journal entry'}`} items={[
                    { label: 'Open entry', onSelect: () => openEntry(entry) },
                    { label: 'Delete entry', danger: true, onSelect: () => setEntryToDelete(entry) },
                  ]} />
                </div>
                {(entry.tags || []).length > 0 && (
                  <div className="flex flex-wrap gap-1 border-t border-[var(--color-line)] px-3 py-2">
                    {entry.tags.map((tag, index) => (
                      <span key={`${tag}-${index}`} className="max-w-full break-all rounded-full bg-[var(--color-surface-2)] px-2 py-1 text-xs text-[var(--color-muted)]">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
          <div className="hidden sm:block">
            <NotionTable tableClassName="min-w-[700px]">
              <TableHeader columns={[
                { id: 'entry', label: 'Entry', className: 'min-w-[240px]' },
                { id: 'mood', label: 'Mood' },
                { id: 'date', label: 'Date' },
                { id: 'tags', label: 'Tags' },
                { id: 'actions', label: '', className: 'w-10' },
              ]} />
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry._id} className="group h-[46px] border-b border-[var(--color-line)] hover:bg-[var(--color-hover)]">
                    <td className="px-3 py-1.5">
                      <button type="button" onClick={() => openEntry(entry)} className="max-w-full truncate font-medium text-[var(--color-text)] hover:underline">
                        {entry.title || 'Untitled reflection'}
                      </button>
                    </td>
                    <td className="px-3 py-1.5 text-sm" title={entry.moodLabel || moodLabels[(entry.mood || 4) - 1]}>
                      {moodEmojis[(entry.mood || 4) - 1]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-sm text-[var(--color-muted)]">
                      {entry.date ? new Date(entry.date).toLocaleDateString() : '—'}
                    </td>
                    <td className="max-w-[220px] px-3 py-1.5 text-sm text-[var(--color-muted)]">
                      <span className="block truncate">{(entry.tags || []).length ? entry.tags.map((tag) => `#${tag}`).join(' ') : '—'}</span>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <RowMenu label={`Actions for ${entry.title || 'journal entry'}`} items={[
                        { label: 'Open entry', onSelect: () => openEntry(entry) },
                        { label: 'Delete entry', danger: true, onSelect: () => setEntryToDelete(entry) },
                      ]} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <CountFooter count={entries.length} columnCount={5} />
            </NotionTable>
          </div>
        </>
      )}

      <InlineAddRow
        noun="journal entry"
        placeholder="Entry title"
        onSubmit={(title) => createMutation.mutateAsync({ title, body: 'Start writing...', mood: 4, moodLabel: 'Good', tags: [] })}
        formatErrorMessage={(error) => getApiErrorMessage(error, 'Could not add journal entry.')}
      />

      <DetailPanel
        open={panelOpen}
        title={selectedEntry ? 'Journal entry' : 'New journal entry'}
        onClose={closePanel}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closePanel}>Cancel</Button>
            <ProgressButton type="submit" form="journal-detail-form" pending={createMutation.isPending || updateMutation.isPending}>
              {selectedEntry ? 'Save entry' : 'Create entry'}
            </ProgressButton>
          </>
        }
      >
        <form id="journal-detail-form" onSubmit={saveEntry} className="space-y-6">
          <input
            autoFocus
            aria-label="Journal entry title"
            value={draft.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            placeholder="Untitled"
            className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] hover:border-[var(--color-line)] focus:border-[var(--color-line)]"
          />
          <div role="radiogroup" aria-label="Mood" className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((mood) => (
              <button
                key={mood}
                type="button"
                role="radio"
                aria-checked={draft.mood === mood}
                onClick={() => setDraft((current) => ({ ...current, mood }))}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-control)] text-xl transition-colors ${draft.mood === mood ? 'bg-[var(--color-accent)]/15 ring-1 ring-[var(--color-accent)]' : 'hover:bg-[var(--color-hover)]'}`}
              >
                {moodEmojis[mood - 1]}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Journal thoughts"
            value={draft.body}
            onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
            rows={10}
            placeholder="Write your thoughts..."
            className="w-full resize-none rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent p-3 text-sm leading-6 text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          />
          <PropertyList>
            <PropertyRow label="Tags">
              <input value={draft.tags} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))} placeholder="work, reflection" className="w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1.5 text-sm outline-none hover:border-[var(--color-line)] focus:border-[var(--color-line)]" />
            </PropertyRow>
          </PropertyList>
          {errorMessage && <p role="alert" className="text-sm text-[var(--color-danger)]">{errorMessage}</p>}
        </form>
      </DetailPanel>

      <ConfirmModal
        isOpen={Boolean(entryToDelete)}
        title="Delete journal entry?"
        message="This entry will be permanently deleted."
        confirmText="Delete"
        loadingText="Deleting..."
        error={deleteMutation.error ? getApiErrorMessage(deleteMutation.error, 'Could not delete this journal entry.') : undefined}
        onConfirm={() => deleteMutation.mutate(entryToDelete._id)}
        onCancel={() => setEntryToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
