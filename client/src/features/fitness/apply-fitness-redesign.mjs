// Usage: node apply-fitness-redesign.mjs path/to/WorkoutSessionsView.jsx
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
const original = readFileSync(file, 'utf8');
let code = original.replace(/\r\n/g, '\n');

function find(marker, from = 0) {
  const at = code.indexOf(marker, from);
  if (at < 0) throw new Error('Nothing changed. Could not find: ' + marker);
  return at;
}
const splice = (start, end, text) => { code = code.slice(0, start) + text + code.slice(end); };
const swap = (old, text) => { const at = find(old); splice(at, at + old.length, text); };
const after = (marker, text) => swap(marker, marker + text);
const between = (from, to, text) => { const at = find(from); splice(at, find(to, at), text); };

after("from './workoutDayStatus';\n", "import WorkoutExerciseCard from './WorkoutExerciseCard';\nimport ExercisePicker from './ExercisePicker';\n");

// Fix: Finish/Skip did nothing if tapped while autosave was running
swap('const syncRunningRef = useRef(false);', 'const syncPromiseRef = useRef(null);');
swap('const flushDraft = useCallback(async () => {\n    if (syncRunningRef.current) return false;\n', 'const runSync = useCallback(async () => {\n');
swap('    syncRunningRef.current = true;\n', '');
swap(`    } finally {
      syncRunningRef.current = false;
    }
    return synced;
  }, [replaceDraft, storeDraft]);
`, `    }
    return synced;
  }, [replaceDraft, storeDraft]);

  // A caller that arrives mid-save waits for that same save.
  const flushDraft = useCallback(() => {
    syncPromiseRef.current ??= runSync().finally(() => { syncPromiseRef.current = null; });
    return syncPromiseRef.current;
  }, [runSync]);
`);

// Fix: a saved workout disappeared after reloading while offline
after('fitnessApi.getActiveWorkoutSession({ signal }),\n', "    networkMode: 'always',\n");
after('getWorkoutSessionDrafts(ownerId),\n', "    networkMode: 'always',\n");
swap(`} else if (local?.pendingStart) {
      replaceDraft(local);
      setSyncStatus('pending');`, `} else if (local && (local.pendingStart
      || (activeSessionQuery.error && local.session?.status === 'in_progress'))) {
      replaceDraft(local);
      setSyncStatus(local.pendingStart || local.dirty ? 'pending' : 'saved');`);

after('const [skipTarget, setSkipTarget] = useState(null);\n', '  const [removeTarget, setRemoveTarget] = useState(null);\n');

// One tap logs a set, using last time's values for empty fields
swap('  const addSet = (exerciseIndex) => {', `  const toggleSet = (exerciseIndex, setIndex, previous) => {
    const exercise = draftRef.current?.session.sessionExercises[exerciseIndex];
    const set = exercise?.sets[setIndex];
    if (!set) return;
    const next = { ...set, completed: !set.completed };
    if (next.completed) {
      ['reps', 'weightKg', 'durationSeconds', 'distanceMeters'].forEach((key) => {
        if (next[key] === undefined && previous?.[key] !== undefined) next[key] = previous[key];
      });
      if (getRequiredSetValue(next, exercise.trackingType) === undefined) return;
      setRestRemaining(restDuration);
    }
    editSession((session) => replaceDraftExercise(session, exerciseIndex, (current) => ({
      ...current,
      sets: current.sets.map((item, index) => (index === setIndex ? next : item)),
    })));
  };

  const addSet = (exerciseIndex) => {`);

// New exercise list, plus the missing "Add exercise" picker
between('          <div className="space-y-3">\n            {(draft.session.sessionExercises', '          {exercisesQuery.error && (', `          <div className="space-y-3">
            {(draft.session.sessionExercises || []).map((exercise, index) => (
              <WorkoutExerciseCard
                key={(exercise.planExerciseIndex ?? exercise.exerciseId ?? exercise.exerciseName) + '-' + index}
                exercise={exercise}
                previousSets={previousSetsByExercise.get(exercise.exerciseName.toLowerCase())}
                weightUnit={selectedWeightUnit}
                busy={Boolean(working)}
                isFirst={index === 0}
                isLast={index === draft.session.sessionExercises.length - 1}
                canSkip={draft.session.mode === 'plan' && exercise.planExerciseIndex !== undefined && isOnline && Boolean(onSkipExercise)}
                onSetChange={(setIndex, field, value) => updateSet(index, setIndex, field, value)}
                onToggleSet={(setIndex, previous) => toggleSet(index, setIndex, previous)}
                onAddSet={() => addSet(index)}
                onRemoveSet={(setIndex) => removeSet(index, setIndex)}
                onNote={(notes) => updateExercise(index, { notes })}
                onMove={(direction) => moveExercise(index, direction)}
                onSkip={() => handleSkipExercise(exercise)}
                onRemove={() => (exercise.sets.some((set) => set.completed) ? setRemoveTarget(index) : removeExercise(index))}
              />
            ))}
          </div>
          <ExercisePicker
            key={draft.sessionId}
            startOpen={!draft.session.sessionExercises?.length}
            exercises={visibleExercises}
            allExercises={exercises}
            search={exerciseSearch}
            onSearch={setExerciseSearch}
            muscleGroup={muscleGroupFilter}
            onMuscleGroup={setMuscleGroupFilter}
            equipment={equipmentFilter}
            onEquipment={setEquipmentFilter}
            loading={exercisesQuery.isPending}
            disabled={Boolean(working)}
            onAdd={addExerciseById}
          />
          
`);

// Rest timer moves into the sticky bar, so it stays visible
between('          {restRemaining > 0 && (', '            <div className="flex flex-wrap items-center justify-between gap-3">\n              <p className="text-sm text-[var(--color-muted)]">\n                Elapsed', `          <div className="sticky bottom-2 z-10 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]/95 p-3 shadow-lg backdrop-blur">
            {restRemaining > 0 && (
              <div className="mb-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span role="timer" className="text-lg font-semibold tabular-nums text-[var(--color-text)]">Rest {restRemaining}s</span>
                  <select aria-label="Rest length" className="h-9 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-[var(--color-text)]" value={restDuration} onChange={(event) => { setRestDuration(Number(event.target.value)); setRestRemaining(Number(event.target.value)); }}>
                    <option value={60}>60 sec</option>
                    <option value={90}>90 sec</option>
                    <option value={120}>120 sec</option>
                  </select>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setRestRemaining(0)}>Skip rest</Button>
                </div>
                <div className="h-1 origin-left rounded bg-[var(--color-accent)] transition-transform duration-1000 motion-reduce:transition-none" style={{ transform: 'scaleX(' + restRemaining / restDuration + ')' }} />
              </div>
            )}
`);

// Less card-inside-card nesting on small screens
swap('<Card className="space-y-4 p-4">', '<div className="space-y-4">');
swap('</Card>\n      ) : completedWorkoutToday', '</div>\n      ) : completedWorkoutToday');

// Clearer wording and summary
swap('Not feeling the plan? Go Your Own Way!', 'Start empty workout');
swap('Stay committed !', 'Keep going');
swap("'Saving…' : 'Skip workout'", "'Saving…' : skipDialogMode === 'today' ? 'Skip today' : 'Skip workout'");
swap('Mark filled sets done', 'Mark all sets done');
swap('Well Earned !', 'Well earned!');
after('{completionSummary.setCount}</dd>\n              </div>\n', `              <div>
                <dt className="text-[var(--color-muted)]">Volume</dt>
                <dd className="mt-1 text-white">{Math.round(completionSummary.volumeKg * (weightUnit === 'lbs' ? LBS_PER_KG : 1))} {weightUnit}</dd>
              </div>
`);
between('            <p className="mt-4 text-xs text-[var(--color-muted)]">\n              Personal records', '            <div className="mt-6 flex justify-end">', '');

swap('      <ConfirmModal\n        isOpen={Boolean(skipTarget)}', `      <ConfirmModal
        isOpen={removeTarget !== null}
        title="Remove this exercise?"
        message="Its completed sets will be removed too."
        confirmText="Remove exercise"
        onConfirm={() => { removeExercise(removeTarget); setRemoveTarget(null); }}
        onCancel={() => setRemoveTarget(null)}
      />
      <ConfirmModal
        isOpen={Boolean(skipTarget)}`);

writeFileSync(file + '.bak', original);
writeFileSync(file, code);
console.log('Done. Backup saved as ' + file + '.bak');
