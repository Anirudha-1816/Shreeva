import { useEffect, useRef, useState } from 'react';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { formatProgressionValue } from './progression.js';

const LBS_PER_KG = 2.20462;
const FIELDS = {
  reps: [['reps', 'Reps'], ['weightKg', 'Weight']],
  duration: [['durationSeconds', 'Seconds']],
  distance: [['distanceMeters', 'Metres']],
};
const box = 'h-11 w-full min-w-0 appearance-none rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-1 text-center text-base text-[var(--color-text)] placeholder:italic placeholder:text-[var(--color-faint)]';
const grid = 'grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1';
const item = 'block min-h-11 w-full px-3 py-2.5 text-left text-sm disabled:opacity-40';

export default function WorkoutExerciseCard({
  exercise, previousSets, weightUnit, busy, isFirst, isLast, canSkip,
  progression, progressionEnabled, suggestionDismissed, weightStep,
  onSetChange, onToggleSet, onAddSet, onRemoveSet, onNote, onMove, onSkip, onRemove,
  onUseSuggestion, onDismissSuggestion, onWeightStepChange,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const fields = FIELDS[exercise.trackingType] || FIELDS.reps;
  const done = exercise.sets.filter((set) => set.completed).length;
  const target = exercise.sets[0];
  const lbs = weightUnit === 'lbs';
  const canRemove = !busy;
  const canMoveUp = !busy && !isFirst;
  const canMoveDown = !busy && !isLast;
  const canSkipExercise = !busy && done === 0;
  const show = (key, value) => {
    if (value === undefined) return '';
    return key === 'weightKg' && lbs ? Number((value * LBS_PER_KG).toFixed(2)) : value;
  };
  const store = (key, value) => (
    key === 'weightKg' && lbs && value !== '' ? Number(value) / LBS_PER_KG : value
  );
  const run = (action) => () => {
    setMenuOpen(false);
    action();
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuTriggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <Card className={`relative space-y-3 p-3 ${menuOpen ? 'z-30' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-semibold text-[var(--color-text)] [overflow-wrap:anywhere]">{exercise.exerciseName}</h3>
          <p className={done && done === exercise.sets.length ? 'text-xs text-[var(--color-success)]' : 'text-xs text-[var(--color-muted)]'}>
            {done} of {exercise.sets.length} sets done
            {target?.targetMinReps !== undefined && `, target ${target.targetMinReps}-${target.targetMaxReps} reps`}
          </p>
        </div>
        <div ref={menuRef} className={`relative shrink-0 ${menuOpen ? 'z-[60]' : ''}`}>
          <button
            ref={menuTriggerRef}
            type="button"
            aria-label={`Options for ${exercise.exerciseName}`}
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-xl text-[var(--color-muted)]"
            onClick={() => setMenuOpen((open) => !open)}
          >
            ⋯
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full z-[60] mt-1 w-52 overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-xl">
            <button type="button" className={item} disabled={!canMoveUp} title={isFirst ? 'This is already the first exercise.' : busy ? 'Workout changes are saving.' : undefined} onClick={run(() => onMove(-1))}>
              {isFirst ? 'Move up (already first)' : 'Move up'}
            </button>
            <button type="button" className={item} disabled={!canMoveDown} title={isLast ? 'This is already the last exercise.' : busy ? 'Workout changes are saving.' : undefined} onClick={run(() => onMove(1))}>
              {isLast ? 'Move down (already last)' : 'Move down'}
            </button>
            {canSkip && (
              <button type="button" className={item} disabled={!canSkipExercise} title={done > 0 ? 'Uncheck or remove completed sets before skipping.' : busy ? 'Workout changes are saving.' : undefined} onClick={run(onSkip)}>
                {done > 0 ? 'Skip (completed sets)' : 'Skip exercise'}
              </button>
            )}
            <button type="button" className={`${item} text-[var(--color-danger)]`} disabled={!canRemove} title={busy ? 'Workout changes are saving.' : undefined} onClick={run(onRemove)}>Remove exercise</button>
            </div>
          )}
        </div>
      </div>

      {progressionEnabled && progression?.lastPerformance && (
        <div className="space-y-2 rounded-lg border border-[var(--color-line)] p-3">
          <p className="text-sm text-[var(--color-muted)]">
            Last: <span className="text-[var(--color-text)]">
              {formatProgressionValue(
                progression.lastPerformance.bestSet,
                progression.lastPerformance.trackingType,
                weightUnit
              )}
            </span>
            {' · '}
            {new Date(progression.lastPerformance.date).toLocaleDateString()}
          </p>
          {exercise.trackingType === 'reps'
            && exercise.equipment !== 'bodyweight'
            && progression.lastPerformance.sets.some((set) => set.weightKg !== undefined) && (
              <label className="flex min-h-11 items-center gap-2 text-xs text-[var(--color-muted)]">
                Weight step ({weightUnit})
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.1"
                  step="0.1"
                  aria-label={`Weight step for ${exercise.exerciseName} in ${weightUnit}`}
                  className="h-10 w-24 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-base text-[var(--color-text)]"
                  value={weightStep}
                  disabled={busy}
                  onChange={(event) => onWeightStepChange(event.target.value)}
                />
              </label>
            )}
          {progression.suggestion && !suggestionDismissed && (
            <div className="space-y-2">
              <p className="text-sm text-[var(--color-text)]">{progression.suggestion.reason}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" disabled={busy} onClick={onUseSuggestion}>
                  Use
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={onDismissSuggestion}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
          {suggestionDismissed && progression.suggestion && (
            <p className="text-xs text-[var(--color-muted)]">Suggestion dismissed for this workout.</p>
          )}
          <details>
            <summary className="min-h-11 cursor-pointer py-3 text-sm text-[var(--color-accent)]">
              Exercise history ({progression.history.length})
            </summary>
            <ul className="space-y-2 text-xs text-[var(--color-muted)]">
              {progression.history.slice(0, 5).map((entry) => {
                const bestSet = entry.bestSet;
                const bestValue = formatProgressionValue(bestSet, entry.trackingType, weightUnit);
                const volume = entry.volumeKg * (weightUnit === 'lbs' ? LBS_PER_KG : 1);
                return (
                  <li
                    key={`${entry.sessionId}:${entry.date.toISOString()}`}
                    className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-[var(--color-line)] pt-2"
                  >
                    <span>{entry.date.toLocaleDateString()}</span>
                    <span>Best: {bestValue}</span>
                    <span>
                      Volume: {entry.trackingType === 'reps'
                        && entry.sets.some((set) => set.weightKg !== undefined)
                        ? `${Number(volume.toFixed(1))} ${weightUnit} × reps`
                        : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      )}

      <div className={`${grid} text-xs text-[var(--color-muted)]`} aria-hidden="true">
        <span>Set</span>
        {fields.map(([key, label]) => (
          <span key={key} className={fields.length === 1 ? 'col-span-2' : ''}>
            {key === 'weightKg' ? `${label} (${weightUnit})` : label}
          </span>
        ))}
      </div>
      <p className="text-xs text-[var(--color-muted)]">
        Enter the required reps, time, or distance before marking a set done.
      </p>
      {!!previousSets?.length && (
        <p className="text-xs text-[var(--color-muted)]">
          Faded numbers are from the previous workout. Enter a value to log it; checking an empty set copies the previous values.
        </p>
      )}
      {exercise.sets.map((set, index) => {
        const previous = previousSets?.[index];
        const [primary] = fields[0];
        const canTick = set.completed || (set[primary] ?? previous?.[primary]) !== undefined;
        return (
          <div key={index} className={`${grid} rounded-lg ${set.completed ? 'bg-[var(--color-success)]/10' : ''}`}>
            <span className="text-center text-sm text-[var(--color-muted)]">{index + 1}</span>
            {fields.map(([key, label]) => (
              <input
                key={key}
                type="number"
                inputMode="decimal"
                min={key === 'weightKg' ? 0 : 1}
                step={key === 'weightKg' ? 0.5 : 1}
                aria-label={`${label}, set ${index + 1}`}
                className={`${box} ${fields.length === 1 ? 'col-span-2' : ''}`}
                placeholder={String(show(key, previous?.[key]))}
                value={show(key, set[key])}
                disabled={busy}
                onChange={(event) => onSetChange(index, key, store(key, event.target.value))}
              />
            ))}
            <button
              type="button"
              aria-label={`Set ${index + 1} done`}
              aria-pressed={Boolean(set.completed)}
              disabled={busy || !canTick}
              title={!canTick ? 'Enter a value or use the previous set before marking this set done.' : busy ? 'Workout changes are saving.' : undefined}
              onClick={() => onToggleSet(index, previous)}
              className={`h-11 rounded-lg border text-lg disabled:opacity-40 ${set.completed ? 'border-[var(--color-success)] bg-[var(--color-success)] text-black' : 'border-[var(--color-line)] text-[var(--color-muted)]'}`}
            >
              ✓
            </button>
            <button type="button" aria-label={`Remove set ${index + 1}`} title={busy ? 'Workout changes are saving.' : undefined} disabled={busy} onClick={() => onRemoveSet(index)} className="h-11 w-11 text-[var(--color-muted)]">×</button>
          </div>
        );
      })}
      <button
        type="button"
        disabled={busy || exercise.sets.length >= 100}
        title={exercise.sets.length >= 100 ? 'An exercise can have up to 100 sets.' : busy ? 'Workout changes are saving.' : undefined}
        onClick={onAddSet}
        className="h-11 w-full rounded-lg text-left text-sm text-[var(--color-muted)]"
      >
        + Add set
      </button>
      {exercise.sets.length >= 100 && (
        <p className="text-xs text-[var(--color-muted)]">An exercise can have up to 100 sets.</p>
      )}
      <input aria-label={`Note for ${exercise.exerciseName}`} className={box} placeholder="Add a note" value={exercise.notes || ''} disabled={busy} onChange={(event) => onNote(event.target.value)} />
    </Card>
  );
}
