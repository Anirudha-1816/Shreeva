import { useState } from 'react';

const box = 'h-11 w-full min-w-0 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-text)]';

export default function ExercisePicker({
  startOpen, exercises, allExercises, search, onSearch, muscleGroup, onMuscleGroup,
  equipment, onEquipment, loading, disabled, onAdd,
}) {
  const [open, setOpen] = useState(startOpen);
  if (!open) {
    return (
      <div>
        <button type="button" disabled={disabled} title={disabled ? 'Wait for the current workout action to finish.' : undefined} onClick={() => setOpen(true)} className="h-12 w-full rounded-xl border border-dashed border-[var(--color-line)] text-sm text-[var(--color-text)]">
          + Add exercise
        </button>
        {disabled && <p className="mt-1 text-xs text-[var(--color-muted)]">Exercise changes are paused while this workout action finishes.</p>}
      </div>
    );
  }
  const filters = [
    ['muscleGroup', 'All muscles', muscleGroup, onMuscleGroup],
    ['equipment', 'All equipment', equipment, onEquipment],
  ];
  return (
    <div className="space-y-2 rounded-xl border border-[var(--color-line)] p-3">
      {disabled && <p className="text-xs text-[var(--color-muted)]">Exercise changes are paused while this workout action finishes.</p>}
      <input type="search" aria-label="Search exercises" placeholder="Search exercises" className={box} value={search} onChange={(event) => onSearch(event.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        {filters.map(([key, all, value, change]) => (
          <select key={key} aria-label={all} className={box} value={value} onChange={(event) => change(event.target.value)}>
            <option value="all">{all}</option>
            {[...new Set(allExercises.map((item) => item[key]).filter(Boolean))].sort().map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        ))}
      </div>
      <ul className="max-h-64 overflow-y-auto">
        {exercises.slice(0, 40).map((exercise) => (
          <li key={exercise._id}>
            <button type="button" disabled={disabled} title={disabled ? 'Wait for the current workout action to finish.' : undefined} className="min-h-11 w-full break-words py-2 text-left text-sm text-[var(--color-text)] [overflow-wrap:anywhere]" onClick={() => { onAdd(exercise._id); onSearch(''); setOpen(false); }}>
              {exercise.name}
            </button>
          </li>
        ))}
      </ul>
      {!exercises.length && (
        <p role="status" className="text-sm text-[var(--color-muted)]">
          {loading ? 'Loading exercises…' : 'No matches. Clear the search or filters.'}
        </p>
      )}
      <button type="button" className="min-h-11 text-sm text-[var(--color-muted)]" onClick={() => setOpen(false)}>Close</button>
    </div>
  );
}
