import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { foodApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { Spinner } from '../../Components/Spinner';
import { DetailPanel } from '../../Components/Notion';
import { ProgressButton } from '../../motion/ProgressButton';

const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'];
const emptyMeal = { name: '', mealType: 'breakfast', calories: '', protein: '', carbs: '', fat: '', isJunkFood: false };

export default function FoodPage() {
  const queryClient = useQueryClient();
  const [activeDate, setActiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [showMealForm, setShowMealForm] = useState(false);
  const [newMeal, setNewMeal] = useState(emptyMeal);

  const mealsQuery = useQuery({
    queryKey: ['food', 'meals', activeDate],
    queryFn: ({ signal }) => foodApi.getMealsByDay(activeDate, { signal }),
  });
  const waterQuery = useQuery({
    queryKey: ['food', 'water'],
    queryFn: ({ signal }) => foodApi.getWaterSummary({ signal }),
  });
  const logMealMutation = useMutation({
    mutationFn: foodApi.logMeal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['food', 'meals'] });
      setShowMealForm(false);
      setNewMeal(emptyMeal);
    },
  });
  const logWaterMutation = useMutation({
    mutationFn: (amount) => foodApi.logWater(amount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['food', 'water'] }),
  });
  const toggleFavoriteMutation = useMutation({
    mutationFn: (id) => foodApi.toggleFavorite(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['food', 'meals'] }),
  });

  const meals = mealsQuery.data || [];
  const totalCalories = meals.reduce((sum, meal) => sum + (meal.calories || 0), 0);
  const totalProtein = meals.reduce((sum, meal) => sum + (meal.protein || 0), 0);
  const totalCarbs = meals.reduce((sum, meal) => sum + (meal.carbs || 0), 0);
  const totalFat = meals.reduce((sum, meal) => sum + (meal.fat || 0), 0);
  const totalWater = waterQuery.data?.totalWater || 0;
  const waterGoal = 2000;
  const mutationError = logMealMutation.error || logWaterMutation.error || toggleFavoriteMutation.error;

  const submitMeal = (event) => {
    event.preventDefault();
    if (!newMeal.name.trim()) return;
    logMealMutation.mutate(newMeal);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)]">Nutrition</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Track meals, macros and hydration</p>
        </div>
        <Button type="button" onClick={() => setShowMealForm(true)}>Log meal</Button>
      </header>

      {(mealsQuery.error || waterQuery.error || mutationError) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {mutationError
            ? getApiErrorMessage(mutationError, 'Could not update nutrition data.')
            : getApiErrorMessage(mealsQuery.error || waterQuery.error, 'Nutrition data could not be loaded.')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={activeDate}
          onChange={(event) => setActiveDate(event.target.value)}
          className="min-h-11 max-w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-base text-[var(--color-text)] sm:text-sm"
        />
        {activeDate === new Date().toISOString().split('T')[0] && (
          <span className="rounded-full bg-[var(--color-accent)]/15 px-2 py-0.5 text-xs text-[var(--color-accent)]">Today</span>
        )}
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ['Calories', `${totalCalories}`, 'kcal'],
          ['Protein', `${totalProtein}g`, 'Target ~150g'],
          ['Carbs', `${totalCarbs}g`, 'Target ~200g'],
          ['Fat', `${totalFat}g`, 'Target ~60g'],
          ['Water', waterQuery.isPending ? '…' : `${(totalWater / 1000).toFixed(1)}L`, `of ${(waterGoal / 1000).toFixed(1)}L`],
        ].map(([label, value, detail]) => (
          <div key={label} className="min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] p-3 text-center">
            <div className="text-xs text-[var(--color-muted)]">{label}</div>
            <div className="mt-1 text-xl font-semibold text-[var(--color-text)]">{value}</div>
            <div className="mt-0.5 text-[10px] text-[var(--color-faint)]">{detail}</div>
          </div>
        ))}
      </section>

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-[var(--color-text)]">Daily hydration</span>
          <span className="text-right text-sm text-[var(--color-muted)]">{totalWater} / {waterGoal} ml</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
          <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${Math.min(100, (totalWater / waterGoal) * 100)}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[250, 500, 750].map((amount) => (
            <Button
              key={amount}
              type="button"
              variant="secondary"
              size="sm"
              pending={logWaterMutation.isPending && logWaterMutation.variables === amount}
              pendingText="Logging…"
              disabled={logWaterMutation.isPending}
              onClick={() => logWaterMutation.mutate(amount)}
            >
              +{amount} ml
            </Button>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-[var(--radius-popover)] border border-[var(--color-line)]">
        <div className="border-b border-[var(--color-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Meals</h2>
        </div>
        {mealsQuery.isPending ? (
          <div className="px-4 py-8 text-center text-sm text-[var(--color-muted)]">Loading meals...</div>
        ) : meals.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-[var(--color-muted)]">No meals logged for this date</div>
        ) : (
          meals.map((meal) => (
            <div key={meal._id} className="flex min-h-[46px] flex-col items-stretch gap-2 border-b border-[var(--color-line)] px-4 py-3 last:border-b-0 hover:bg-[var(--color-hover)] sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                aria-busy={toggleFavoriteMutation.isPending && toggleFavoriteMutation.variables === meal._id}
                disabled={toggleFavoriteMutation.isPending && toggleFavoriteMutation.variables === meal._id}
                onClick={() => toggleFavoriteMutation.mutate(meal._id)}
                aria-label={meal.isFavorite ? `Remove ${meal.name} from favorites` : `Add ${meal.name} to favorites`}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
                  {toggleFavoriteMutation.isPending && toggleFavoriteMutation.variables === meal._id && <Spinner label="Updating favorite" />}
                  <span className="truncate">{meal.name}</span>
                </span>
                <span className="text-xs capitalize text-[var(--color-muted)]">{meal.mealType} · {meal.calories || 0} kcal</span>
              </button>
              <span className="self-end whitespace-nowrap text-xs text-[var(--color-muted)] sm:self-auto">{meal.protein || 0}P / {meal.carbs || 0}C / {meal.fat || 0}F</span>
            </div>
          ))
        )}
      </section>

      <DetailPanel
        open={showMealForm}
        title="Log meal"
        onClose={() => setShowMealForm(false)}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setShowMealForm(false)}>Cancel</Button>
            <ProgressButton type="submit" form="meal-form" pending={logMealMutation.isPending} pendingText="Saving meal…">Save meal</ProgressButton>
          </>
        }
      >
        <form id="meal-form" onSubmit={submitMeal} className="space-y-5">
          <input
            autoFocus
            aria-label="Meal name"
            value={newMeal.name}
            onChange={(event) => setNewMeal((current) => ({ ...current, name: event.target.value }))}
            placeholder="Meal name"
            className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 text-2xl font-semibold text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus:border-[var(--color-line)]"
          />
          <label className="block text-xs text-[var(--color-muted)]">
            Meal type
            <select
              value={newMeal.mealType}
              onChange={(event) => setNewMeal((current) => ({ ...current, mealType: event.target.value }))}
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)]"
            >
              {mealTypes.map((type) => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['calories', 'Calories'],
              ['protein', 'Protein (g)'],
              ['carbs', 'Carbs (g)'],
              ['fat', 'Fat (g)'],
            ].map(([field, label]) => (
              <label key={field} className="text-xs text-[var(--color-muted)]">
                {label}
                <input
                  type="number"
                  value={newMeal[field]}
                  onChange={(event) => setNewMeal((current) => ({ ...current, [field]: Number(event.target.value) || '' }))}
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
            <input
              type="checkbox"
              checked={newMeal.isJunkFood}
              onChange={(event) => setNewMeal((current) => ({ ...current, isJunkFood: event.target.checked }))}
              className="accent-[var(--color-accent)]"
            />
            Junk food
          </label>
        </form>
      </DetailPanel>
    </div>
  );
}
