import { useState } from 'react';

const box = 'h-11 w-full min-w-0 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-text)]';

export default function ExercisePicker({
  startOpen, exercises, allExercises, search, onSearch, muscleGroup, onMuscleGroup,
  equipment, onEquipment, loading, disabled, onAdd,
}) {
  const [open, setOpen] = useState(startOpen);
  if (!open) {
    return (
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="h-12 w-full rounded-xl border border-dashed border-[var(--color-line)] text-sm text-[var(--color-text)]">
        + Add exercise
      </button>
    );
  }
  const filters = [
    ['muscleGroup', 'All muscles', muscleGroup, onMuscleGroup],
    ['equipment', 'All equipment', equipment, onEquipment],
  ];
  return (
    <div className="space-y-2 rounded-xl border border-[var(--color-line)] p-3">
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
            <button type="button" disabled={disabled} className="min-h-11 w-full py-2 text-left text-sm text-[var(--color-text)]" onClick={() => { onAdd(exercise._id); onSearch(''); setOpen(false); }}>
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
      <button type="button" className="h-11 text-sm text-[var(--color-muted)]" onClick={() => setOpen(false)}>Close</button>
    </div>
  );
}
