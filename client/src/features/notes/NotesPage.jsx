import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { notesApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { QueryLoading } from '../../Components/QueryLoading';
import { Spinner } from '../../Components/Spinner';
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

const inputClassName = 'w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1.5 text-sm text-[var(--color-text)] outline-none hover:border-[var(--color-line)] focus:border-[var(--color-line)] focus:bg-[var(--color-hover)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]';

function createDraft(note) {
  return {
    title: note?.title || '',
    body: note?.body || '',
    tagsText: note?.tags?.join(', ') || '',
    pinned: Boolean(note?.pinned),
    isArchived: Boolean(note?.isArchived),
  };
}

function tagsFromText(value) {
  return value.split(',').map((tag) => tag.trim()).filter(Boolean);
}

export default function NotesPage() {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const [filter, setFilter] = useState('all');
  const [selectedNote, setSelectedNote] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [draft, setDraft] = useState(() => createDraft());
  const [errorMessage, setErrorMessage] = useState('');
  const [noteToDelete, setNoteToDelete] = useState(null);

  const notesQuery = useQuery({
    queryKey: ['notes'],
    queryFn: ({ signal }) => notesApi.getAll({}, { signal }),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notes'] });
  const createMutation = useMutation({
    mutationFn: notesApi.create,
    onSuccess: invalidate,
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => notesApi.update(id, data),
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: notesApi.delete,
    onSuccess: () => {
      invalidate();
      setNoteToDelete(null);
      setSelectedNote(null);
    },
  });
  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }) => pinned ? notesApi.unpin(id) : notesApi.pin(id),
    onSuccess: invalidate,
  });

  const notes = notesQuery.data?.notes || [];
  const visibleNotes = notes.filter((note) => {
    if (filter === 'pinned') return note.pinned;
    if (filter === 'archived') return note.isArchived;
    return !note.isArchived;
  });

  const openCreate = () => {
    setSelectedNote(null);
    setDraft(createDraft());
    setErrorMessage('');
    setIsCreateOpen(true);
  };
  const openNote = (note) => {
    setSelectedNote(note);
    setDraft(createDraft(note));
    setErrorMessage('');
    setIsCreateOpen(false);
  };
  const closePanel = () => {
    setSelectedNote(null);
    setIsCreateOpen(false);
  };
  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };
  const saveNote = async (event) => {
    event.preventDefault();
    if (!draft.body.trim()) {
      setErrorMessage('Note content is required.');
      return;
    }
    const payload = {
      title: draft.title.trim(),
      body: draft.body.trim(),
      tags: tagsFromText(draft.tagsText),
      pinned: draft.pinned,
      isArchived: draft.isArchived,
    };
    try {
      if (selectedNote) await updateMutation.mutateAsync({ id: selectedNote._id, data: payload });
      else await createMutation.mutateAsync(payload);
      closePanel();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Could not save this note.'));
    }
  };

  if (notesQuery.isPending) {
    return <QueryLoading label="Loading notes" onRetry={() => notesQuery.refetch()} />;
  }

  const panelOpen = isCreateOpen || Boolean(selectedNote);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Notes</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Capture your thoughts, ideas, and reminders</p>
        </div>
        <SplitNewButton
          label="New"
          onClick={openCreate}
          options={[{ label: 'New note with details', onSelect: openCreate }]}
        />
      </header>

      {pinMutation.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(pinMutation.error, 'Could not update this note.')}
        </p>
      )}

      <div role="tablist" aria-label="Note views" className="flex gap-1 border-b border-[var(--color-line)]">
        {[
          ['all', 'All'],
          ['pinned', 'Pinned'],
          ['archived', 'Archived'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-t-[var(--radius-control)] px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent)] ${
              filter === value
                ? 'border-b-2 border-[var(--color-text)] text-[var(--color-text)]'
                : 'text-[var(--color-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notesQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(notesQuery.error, 'Could not load notes.')}{' '}
          <button type="button" className="underline" onClick={() => notesQuery.refetch()}>Retry</button>
        </p>
      )}

      {visibleNotes.length === 0 ? (
        <div className="rounded-[var(--radius-control)] border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
          No notes in this view
        </div>
      ) : (
        <>
        <p className="text-xs text-[var(--color-faint)] sm:hidden">{visibleNotes.length} notes</p>
        <div className="space-y-2 sm:hidden">
          {visibleNotes.map((note) => (
            <article
              key={note._id}
              className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-surface)] p-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => openNote(note)}
                  className="min-h-11 min-w-0 flex-1 break-words text-left font-medium text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                >
                  {note.title || 'Untitled'}
                </button>
                <RowMenu
                  label={`Actions for ${note.title || 'Untitled'}`}
                  items={[
                    { label: 'Open details', onSelect: () => openNote(note) },
                    { label: 'Delete note', danger: true, onSelect: () => setNoteToDelete(note) },
                  ]}
                />
              </div>
              <p className="truncate text-sm text-[var(--color-muted)]">
                {(note.tags || []).join(', ') || 'No tags'}
              </p>
              <div className="flex items-center justify-between gap-3 text-xs text-[var(--color-muted)]">
                <button
                  type="button"
                  aria-label={note.pinned ? `Unpin ${note.title || 'Untitled'}` : `Pin ${note.title || 'Untitled'}`}
                  aria-busy={pinMutation.isPending && pinMutation.variables?.id === note._id}
                  disabled={pinMutation.isPending && pinMutation.variables?.id === note._id}
                  onClick={() => pinMutation.mutate({ id: note._id, pinned: note.pinned })}
                  className={`min-h-11 rounded-full px-3 text-xs ${
                    note.pinned ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'bg-[var(--color-surface-2)]'
                  }`}
                >
                  {pinMutation.isPending && pinMutation.variables?.id === note._id
                    ? <><Spinner label="Updating pin" /> Saving…</>
                    : note.pinned ? 'Pinned' : 'Pin note'}
                </button>
                <span className="shrink-0">
                  Updated {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() : '—'}
                </span>
              </div>
            </article>
          ))}
        </div>
        <NotionTable className="hidden sm:block" tableClassName="min-w-[720px]">
          <TableHeader columns={[
            { id: 'title', label: 'Title', className: 'min-w-[240px]' },
            { id: 'tags', label: 'Tags' },
            { id: 'pinned', label: 'Pinned' },
            { id: 'updated', label: 'Updated' },
            { id: 'actions', label: '', className: 'w-10' },
          ]} />
          <tbody>
            {visibleNotes.map((note) => (
              <motion.tr
                key={note._id}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.16 }}
                className="group h-[46px] border-b border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)]"
              >
                <td className="px-3 py-1.5">
                  <button type="button" onClick={() => openNote(note)} className="max-w-full truncate text-left font-medium text-[var(--color-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
                    {note.title || 'Untitled'}
                  </button>
                </td>
                <td className="max-w-[220px] px-3 py-1.5">
                  <span className="block truncate text-sm text-[var(--color-muted)]">
                    {(note.tags || []).join(', ') || '—'}
                  </span>
                </td>
                <td className="px-3 py-1.5">
                  <button
                    type="button"
                    aria-label={note.pinned ? `Unpin ${note.title || 'Untitled'}` : `Pin ${note.title || 'Untitled'}`}
                    aria-busy={pinMutation.isPending && pinMutation.variables?.id === note._id}
                    disabled={pinMutation.isPending && pinMutation.variables?.id === note._id}
                    onClick={() => pinMutation.mutate({ id: note._id, pinned: note.pinned })}
                    className={`rounded-full px-2 py-0.5 text-xs ${note.pinned ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'text-[var(--color-faint)]'}`}
                  >
                    {pinMutation.isPending && pinMutation.variables?.id === note._id
                      ? <Spinner label="Updating pin" />
                      : note.pinned ? 'Pinned' : 'No'}
                  </button>
                </td>
                <td className="whitespace-nowrap px-3 py-1.5 text-sm text-[var(--color-muted)]">
                  {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() : '—'}
                </td>
                <td className="px-2 py-1.5 text-right">
                  <RowMenu
                    label={`Actions for ${note.title || 'Untitled'}`}
                    items={[
                      { label: 'Open details', onSelect: () => openNote(note) },
                      { label: 'Delete note', danger: true, onSelect: () => setNoteToDelete(note) },
                    ]}
                  />
                </td>
              </motion.tr>
            ))}
          </tbody>
          <CountFooter count={visibleNotes.length} columnCount={5} />
        </NotionTable>
        </>
      )}

      {filter !== 'archived' && (
        <InlineAddRow
          noun="note"
          placeholder="Note title"
          onSubmit={(title) => createMutation.mutateAsync({ title, body: 'Start writing...', pinned: false })}
          formatErrorMessage={(error) => getApiErrorMessage(error, 'Could not add note.')}
        />
      )}

      <DetailPanel
        open={panelOpen}
        title={selectedNote ? 'Note details' : 'New note'}
        onClose={closePanel}
        footer={(
          <>
            <Button type="button" variant="secondary" onClick={closePanel}>Cancel</Button>
            <ProgressButton type="submit" form="note-detail-form" pending={createMutation.isPending || updateMutation.isPending}>
              {selectedNote ? 'Save changes' : 'Create note'}
            </ProgressButton>
          </>
        )}
      >
        <form id="note-detail-form" onSubmit={saveNote} className="space-y-6">
          <input
            autoFocus
            aria-label="Note title"
            value={draft.title}
            onChange={(event) => updateDraft('title', event.target.value)}
            placeholder="Untitled"
            className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] hover:border-[var(--color-line)] focus:border-[var(--color-line)]"
          />
          <textarea
            aria-label="Note content"
            value={draft.body}
            onChange={(event) => updateDraft('body', event.target.value)}
            rows={10}
            placeholder="Start writing..."
            className="w-full resize-none rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent p-3 text-sm leading-6 text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
          />
          <PropertyList>
            <PropertyRow label="Tags">
              <input value={draft.tagsText} onChange={(event) => updateDraft('tagsText', event.target.value)} placeholder="Tags" className={inputClassName} />
            </PropertyRow>
            <PropertyRow label="Pinned">
              <input type="checkbox" checked={draft.pinned} onChange={(event) => updateDraft('pinned', event.target.checked)} className="accent-[var(--color-accent)]" />
            </PropertyRow>
            <PropertyRow label="Archived">
              <input type="checkbox" checked={draft.isArchived} onChange={(event) => updateDraft('isArchived', event.target.checked)} className="accent-[var(--color-accent)]" />
            </PropertyRow>
          </PropertyList>
          {errorMessage && <p role="alert" className="text-sm text-[var(--color-danger)]">{errorMessage}</p>}
        </form>
      </DetailPanel>

      <ConfirmModal
        isOpen={Boolean(noteToDelete)}
        title="Delete note?"
        message={`Delete "${noteToDelete?.title || 'Untitled'}"? This action cannot be undone.`}
        confirmText="Delete"
        loadingText="Deleting..."
        error={deleteMutation.error ? getApiErrorMessage(deleteMutation.error, 'Could not delete this note.') : undefined}
        onConfirm={() => deleteMutation.mutate(noteToDelete._id)}
        onCancel={() => setNoteToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
