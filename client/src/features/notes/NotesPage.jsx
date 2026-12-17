import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';

export default function NotesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [noteToDelete, setNoteToDelete] = useState(null);

  const { data: notesData, isPending, error, refetch } = useQuery({
    queryKey: ['notes'],
    queryFn: ({ signal }) => notesApi.getAll({}, { signal }),
  });

  const notes = notesData?.notes || [];

  const createMutation = useMutation({
    mutationFn: notesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setShowForm(false);
      setTitle('');
      setContent('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: notesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setNoteToDelete(null);
    },
  });

  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }) => pinned ? notesApi.unpin(id) : notesApi.pin(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
  });

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Notes</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Capture your thoughts, ideas, and reminders</p>
        </div>
        <Button onClick={() => setShowForm(true)} variant="primary">New Note</Button>
      </header>

      {(createMutation.error || deleteMutation.error || pinMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(createMutation.error || deleteMutation.error || pinMutation.error).response?.data?.message || 'Could not save your note'}
        </p>
      )}

      {showForm && (
        <Card className="p-4">
          <h3 className="font-medium mb-3">Create Note</h3>
          <form onSubmit={(e) => { e.preventDefault(); if (content.trim()) createMutation.mutate({ title, body: content }); }} className="space-y-3">
            <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Content</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg p-3 text-sm text-white focus:outline-none"
                placeholder="Start writing..."
                required
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={createMutation.isPending || !content.trim()}>Save</Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {isPending ? (
        <p className="text-center py-8 text-[var(--color-muted)]">Loading notes...</p>
      ) : error ? (
        <div className="text-center py-8 text-[var(--color-danger)]">
          <p>{getApiErrorMessage(error, 'Could not load notes.')}</p>
          <Button variant="secondary" className="mt-2" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : notes.length === 0 ? (
        <EmptyState icon="📝" title="No notes yet" description="Capture your thoughts" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map((note) => (
            <Card key={note._id} className="p-4 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-white">{note.title || 'Untitled'}</h3>
                  <button onClick={() => pinMutation.mutate({ id: note._id, pinned: note.pinned })} className="text-lg">
                    {note.pinned ? '📌' : '📍'}
                  </button>
                </div>
                <p className="text-sm text-[var(--color-muted)] whitespace-pre-wrap">{note.body}</p>
              </div>
              <div className="flex justify-end mt-4">
                <button
                  onClick={() => setNoteToDelete(note)}
                  disabled={deleteMutation.isPending}
                  className="text-[var(--color-danger)] disabled:opacity-50"
                  aria-label="Delete note"
                >
                  🗑️
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(noteToDelete)}
        title="Delete note?"
        message={`Delete "${noteToDelete?.title || 'Untitled'}"? This action cannot be undone.`}
        confirmText="Delete"
        onConfirm={() => deleteMutation.mutate(noteToDelete._id)}
        onCancel={() => setNoteToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}