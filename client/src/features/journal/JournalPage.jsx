import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { journalApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';

export default function JournalPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState(4);
  const [tagInput, setTagInput] = useState('');
  const [entryToDelete, setEntryToDelete] = useState(null);

  const { data: entriesData, isPending, error, refetch } = useQuery({
    queryKey: ['journal', 'entries'],
    queryFn: ({ signal }) => journalApi.getEntries({}, { signal }),
  });

  const entries = entriesData?.entries || [];

  const createMutation = useMutation({
    mutationFn: (data) => journalApi.createEntry(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal'] });
      setShowForm(false);
      setTitle('');
      setBody('');
      setMood(4);
      setTagInput('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => journalApi.deleteEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal'] });
      setEntryToDelete(null);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (body.trim()) {
      const tags = tagInput ? tagInput.split(',').map(t => t.trim()).filter(Boolean) : [];
      const moodLabels = ['Terrible', 'Bad', 'Neutral', 'Good', 'Great'];
      createMutation.mutate({
        title,
        body,
        mood: Number(mood),
        moodLabel: moodLabels[mood - 1],
        tags,
      });
    }
  };

  const moodEmojis = ['😢', '😕', '😐', '🙂', '😁'];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Journal & Diary</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Reflect on your day and track your mood</p>
        </div>
        <Button onClick={() => setShowForm(true)} variant="primary">New Entry</Button>
      </header>

      {(createMutation.error || deleteMutation.error) && <p role="alert" className="text-sm text-[var(--color-danger)]">{(createMutation.error || deleteMutation.error).response?.data?.message || 'Could not update the journal'}</p>}

      {showForm && (
        <Card className="p-4">
          <h3 className="font-medium mb-3">New Journal Entry</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. A breakthrough day"
            />
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Mood: {['Terrible', 'Bad', 'Neutral', 'Good', 'Great'][mood - 1]}</label>
              <div className="flex gap-4">
                {[1, 2, 3, 4, 5].map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => setMood(m)}
                    className={`text-2xl p-2 rounded-lg transition-all ${mood === m ? 'bg-[var(--color-accent)]/20 border border-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-2)]'}`}
                  >
                    {moodEmojis[m - 1]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Body / Thoughts</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
                className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg p-3 text-sm text-white placeholder-[var(--color-faint)] focus:outline-none focus:border-white"
                placeholder="Write your thoughts..."
                required
              />
            </div>
            <Input
              label="Tags (comma separated)"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="work, reflection, fitness"
            />
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={createMutation.isPending || !body.trim()}>
                {createMutation.isPending ? 'Saving...' : 'Save Entry'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {isPending ? (
        <p className="text-center py-8 text-[var(--color-muted)]">Loading entries...</p>
      ) : error ? (
        <div className="text-center py-8 text-[var(--color-danger)]">
          <p>{getApiErrorMessage(error, 'Could not load journal entries.')}</p>
          <Button variant="secondary" className="mt-2" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : entries.length === 0 ? (
        <EmptyState icon="📓" title="No journal entries" description="Write your first reflection" />
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <Card key={entry._id} className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{moodEmojis[entry.mood - 1] || '😐'}</span>
                  <div>
                    {entry.title && <h3 className="font-semibold text-white">{entry.title}</h3>}
                    <p className="text-xs text-[var(--color-muted)]">{new Date(entry.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <button
                  onClick={() => setEntryToDelete(entry)}
                  disabled={deleteMutation.isPending}
                  className="p-2 rounded-lg hover:bg-[var(--color-danger)]/20 text-[var(--color-danger)]"
                  aria-label="Delete entry"
                >
                  🗑️
                </button>
              </div>
              <p className="text-sm text-[var(--color-text)] whitespace-pre-wrap mb-3">{entry.body}</p>
              {entry.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {entry.tags.map((t, i) => (
                    <span key={i} className="text-xs bg-[var(--color-surface-2)] text-[var(--color-muted)] px-2 py-0.5 rounded">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(entryToDelete)}
        title="Delete journal entry?"
        message="This entry will be permanently deleted. This action cannot be undone."
        confirmText="Delete"
        onConfirm={() => deleteMutation.mutate(entryToDelete._id)}
        onCancel={() => setEntryToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}