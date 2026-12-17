import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { goalsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';
import { ProgressBar } from '../../Components/ProgressBar';

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ title: '', description: '', category: 'personal', type: 'short', targetDate: '' });

  const { data: goals = [], isPending, error, refetch } = useQuery({
    queryKey: ['goals'],
    queryFn: ({ signal }) => goalsApi.getAll({}, { signal }),
  });

  const createMutation = useMutation({
    mutationFn: goalsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      setShowForm(false);
      setFormData({ title: '', description: '', category: 'personal', type: 'short', targetDate: '' });
    },
  });

  if (isPending) return <div className="text-center py-12 text-[var(--color-muted)]">Loading goals...</div>;
  if (error) return <div className="text-center py-8 text-[var(--color-danger)]">{getApiErrorMessage(error, 'Could not load goals.')} <button className="underline" onClick={() => refetch()}>Retry</button></div>;

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Goals</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Define milestones and track your long-term progress</p>
        </div>
        <Button onClick={() => setShowForm(true)} variant="primary">New Goal</Button>
      </header>

      {createMutation.error && <p role="alert" className="text-sm text-[var(--color-danger)]">{createMutation.error.response?.data?.message || 'Could not create the goal'}</p>}

      {showForm && (
        <Card className="p-4">
          <h3 className="font-medium mb-3">Create Goal</h3>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (formData.title) {
              const payload = { ...formData };
              if (!payload.targetDate) delete payload.targetDate;
              createMutation.mutate(payload);
            }
          }} className="space-y-3">
            <Input label="Title" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} required />
            <Input label="Description" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
            <div className="grid grid-cols-2 gap-3">
              <select onChange={(e) => setFormData({...formData, category: e.target.value})} className="bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white">
                {['health', 'career', 'finance', 'learning', 'relationships', 'personal'].map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)}
              </select>
              <select onChange={(e) => setFormData({...formData, type: e.target.value})} className="bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white">
                <option value="short">Short Term</option>
                <option value="long">Long Term</option>
              </select>
            </div>
            <Input type="date" label="Target Date" onChange={(e) => setFormData({...formData, targetDate: e.target.value})} />
            <div className="flex gap-2">
              <Button type="submit" variant="primary">Save Goal</Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {goals.length === 0 ? (
        <EmptyState icon="🏆" title="No goals yet" description="Define your purpose" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => (
            <Card key={g._id} className="p-4">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-white">{g.title}</h3>
                <span className="text-xs bg-[var(--color-surface-2)] text-[var(--color-muted)] px-2 py-0.5 rounded uppercase">{g.category}</span>
              </div>
              <p className="text-sm text-[var(--color-muted)] mb-4">{g.description}</p>
              <ProgressBar value={g.progress} max={100} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}