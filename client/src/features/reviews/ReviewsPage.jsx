import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ProgressButton } from '../../motion/ProgressButton';

const EMPTY_DAILY = { mood: '', win: '', lesson: '', tomorrowFocus: '' };
const EMPTY_WEEKLY = { summary: '', reflection: '', nextWeekFocus: '' };

const toDailyDraft = (review) => ({
  mood: review?.mood ? String(review.mood) : '',
  win: review?.win || '',
  lesson: review?.lesson || '',
  tomorrowFocus: review?.tomorrowFocus || '',
});

const toWeeklyDraft = (review) => ({
  summary: review?.summary || '',
  reflection: review?.reflection || '',
  nextWeekFocus: review?.nextWeekFocus || '',
});

function ReviewTextarea({ label, value, onChange, rows = 4 }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[var(--color-text)]">{label}</span>
      <textarea
        value={value}
        onChange={onChange}
        rows={rows}
        className="w-full resize-y rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      />
    </label>
  );
}

export default function ReviewsPage() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('daily');
  const [dailyDraft, setDailyDraft] = useState(EMPTY_DAILY);
  const [weeklyDraft, setWeeklyDraft] = useState(EMPTY_WEEKLY);
  const [savedPeriod, setSavedPeriod] = useState(null);

  const dailyQuery = useQuery({
    queryKey: ['reviews', 'daily'],
    queryFn: ({ signal }) => reviewsApi.getDaily({}, { signal }),
  });
  const weeklyQuery = useQuery({
    queryKey: ['reviews', 'weekly'],
    queryFn: ({ signal }) => reviewsApi.getWeekly({}, { signal }),
  });

  useEffect(() => {
    if (dailyQuery.data) setDailyDraft(toDailyDraft(dailyQuery.data));
  }, [dailyQuery.data]);
  useEffect(() => {
    if (weeklyQuery.data) setWeeklyDraft(toWeeklyDraft(weeklyQuery.data));
  }, [weeklyQuery.data]);

  const dailyMutation = useMutation({
    mutationFn: (draft) => dailyQuery.data?._id
      ? reviewsApi.updateDaily(dailyQuery.data._id, draft)
      : reviewsApi.createDaily(draft),
    onSuccess: async () => {
      setSavedPeriod('daily');
      await queryClient.invalidateQueries({ queryKey: ['reviews', 'daily'] });
    },
  });
  const weeklyMutation = useMutation({
    mutationFn: (draft) => weeklyQuery.data?._id
      ? reviewsApi.updateWeekly(weeklyQuery.data._id, draft)
      : reviewsApi.createWeekly(draft),
    onSuccess: async () => {
      setSavedPeriod('weekly');
      await queryClient.invalidateQueries({ queryKey: ['reviews', 'weekly'] });
    },
  });

  const isDaily = period === 'daily';
  const currentQuery = isDaily ? dailyQuery : weeklyQuery;
  const currentMutation = isDaily ? dailyMutation : weeklyMutation;
  const currentDraft = isDaily ? dailyDraft : weeklyDraft;
  const updateDraft = isDaily ? setDailyDraft : setWeeklyDraft;
  const fields = isDaily
    ? [
        { name: 'win', label: 'What went well today?' },
        { name: 'lesson', label: 'What did you learn?' },
        { name: 'tomorrowFocus', label: "What's tomorrow's focus?" },
      ]
    : [
        { name: 'summary', label: 'How was your week?' },
        { name: 'reflection', label: 'What are you taking away from it?' },
        { name: 'nextWeekFocus', label: 'What will you focus on next week?' },
      ];
  const canSave = isDaily
    ? Boolean(dailyDraft.mood || dailyDraft.win.trim() || dailyDraft.lesson.trim() || dailyDraft.tomorrowFocus.trim())
    : Boolean(weeklyDraft.summary.trim() || weeklyDraft.reflection.trim() || weeklyDraft.nextWeekFocus.trim());

  const handleSubmit = (event) => {
    event.preventDefault();
    setSavedPeriod(null);
    if (isDaily) {
      dailyMutation.mutate({
        ...dailyDraft,
        mood: dailyDraft.mood ? Number(dailyDraft.mood) : undefined,
      });
    } else {
      weeklyMutation.mutate(weeklyDraft);
    }
  };

  if (currentQuery.isPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-accent)] border-t-transparent motion-reduce:animate-none" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--color-text)]">Reviews</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Reflect on your progress and choose what comes next.</p>
      </header>

      <div role="tablist" aria-label="Review period" className="flex gap-1 border-b border-[var(--color-line)]">
        {[
          ['daily', 'Daily'],
          ['weekly', 'Weekly'],
        ].map(([value, label]) => (
          <button
            key={value}
            id={`review-tab-${value}`}
            type="button"
            role="tab"
            aria-selected={period === value}
            aria-controls={`review-panel-${value}`}
            onClick={() => {
              setPeriod(value);
              setSavedPeriod(null);
            }}
            className={`rounded-t-[var(--radius-control)] border-b-2 px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${
              period === value
                ? 'border-[var(--color-text)] text-[var(--color-text)]'
                : 'border-transparent text-[var(--color-muted)] hover:bg-[var(--color-hover)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {currentQuery.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(currentQuery.error, `Could not load the ${period} review.`)}{' '}
          <button type="button" className="underline" onClick={() => currentQuery.refetch()}>Retry</button>
        </p>
      )}

      <section
        id={`review-panel-${period}`}
        role="tabpanel"
        aria-labelledby={`review-tab-${period}`}
        className="rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {isDaily && (
            <label className="block max-w-xs space-y-1.5">
              <span className="text-sm font-medium text-[var(--color-text)]">How did today feel?</span>
              <select
                value={dailyDraft.mood}
                onChange={(event) => setDailyDraft((draft) => ({ ...draft, mood: event.target.value }))}
                className="w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
              >
                <option value="">Choose a mood (optional)</option>
                {[1, 2, 3, 4, 5].map((mood) => <option key={mood} value={mood}>{mood} / 5</option>)}
              </select>
            </label>
          )}

          {fields.map((field) => (
            <ReviewTextarea
              key={field.name}
              label={field.label}
              value={currentDraft[field.name]}
              onChange={(event) => updateDraft((draft) => ({ ...draft, [field.name]: event.target.value }))}
            />
          ))}

          {currentMutation.error && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {getApiErrorMessage(currentMutation.error, `Could not save the ${period} review.`)}
            </p>
          )}
          {savedPeriod === period && (
            <p role="status" className="text-sm text-[var(--color-success)]">Review saved.</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <ProgressButton type="submit" pending={currentMutation.isPending} disabled={!canSave}>
              {currentQuery.data ? 'Save changes' : 'Save review'}
            </ProgressButton>
            <Button
              type="button"
              variant="secondary"
              onClick={() => updateDraft(isDaily ? toDailyDraft(dailyQuery.data) : toWeeklyDraft(weeklyQuery.data))}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
