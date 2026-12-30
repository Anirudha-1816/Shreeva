import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { foodApi, settingsApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Button } from '../../Components/Button';
import { ConfirmModal } from '../../Components/ConfirmModal';
import { DetailPanel } from '../../Components/Notion';
import { ProgressBar } from '../../Components/ProgressBar';
import { ProgressButton } from '../../motion/ProgressButton';
import {
  formatNutrient,
  nutrientDefinitions,
  nutrientGroups,
  scaleNutrients,
  sumMealNutrients,
} from './nutrition';

const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'];
const emptyMeal = { name: '', mealType: 'breakfast', calories: '', protein: '', carbs: '', fat: '', isJunkFood: false };
const inputClass = 'min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-2 text-base text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]';
const searchableNutrients = Object.keys(nutrientDefinitions);

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localTime(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function toLocalDateTimeIso(dateKey, time) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function NutrientValue({ value, nutrientKey, suffix = '' }) {
  const definition = nutrientDefinitions[nutrientKey];
  return <>{formatNutrient(value)}{value !== null && value !== undefined ? `${suffix} ${definition?.unit || ''}` : ''}</>;
}

function NutrientRows({
  nutrients,
  targets,
  coverage,
  totalEntries,
  compact = false,
  keys = searchableNutrients,
}) {
  return (
    <dl className={compact ? 'space-y-2' : 'grid gap-2 sm:grid-cols-2'}>
      {keys.map((key) => {
        const definition = nutrientDefinitions[key];
        const value = nutrients?.[key];
        const target = targets?.[key];
        const hasTarget = Number.isFinite(target);
        const percentage = hasTarget && target > 0 && Number.isFinite(value)
          ? Math.min((value / target) * 100, 100)
          : null;
        return (
          <div key={key} className="min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] px-3 py-2">
            <div className="flex items-start justify-between gap-2">
              <dt className="text-xs text-[var(--color-muted)]">{definition.label}</dt>
              <dd className="text-right text-xs font-semibold text-[var(--color-text)]">
                <NutrientValue value={value} nutrientKey={key} />
              </dd>
            </div>
            {hasTarget && (
              <>
                <div className="mt-1 flex justify-between gap-2 text-[10px] text-[var(--color-faint)]">
                  <span>{target > 0 ? `${percentage?.toFixed(0)}% of target` : 'Target is 0'}</span>
                  <span>{target > 0 && Number.isFinite(value)
                    ? (value <= target ? `${formatNutrient(target - value)} left` : `${formatNutrient(value - target)} over`)
                    : `Target ${formatNutrient(target)} ${definition.unit}`}</span>
                </div>
                {percentage !== null && <ProgressBar value={percentage} className="mt-1" height="h-1.5" />}
              </>
            )}
            {!hasTarget && <p className="mt-1 text-[10px] text-[var(--color-faint)]">No target set</p>}
            {coverage && coverage[key] < totalEntries && (
              <p className="mt-1 text-[10px] text-[var(--color-faint)]">
                {coverage[key] ? `${coverage[key]} of ${totalEntries} foods report this` : 'No nutrient data reported'}
              </p>
            )}
          </div>
        );
      })}
    </dl>
  );
}

function MacroTargetChart({ nutrients, targets }) {
  const keys = ['calories', 'protein', 'carbs', 'fat', 'fiber'];
  const configured = keys.filter((key) => Number.isFinite(targets?.[key]) && targets[key] > 0);

  return (
    <section className="mt-4 rounded-xl border border-[var(--color-line)] p-3 sm:p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">Macro target progress</h3>
        <p className="mt-1 text-xs text-[var(--color-muted)]">Visualized only for targets you set.</p>
      </div>
      {configured.length ? (
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {configured.map((key) => {
            const value = nutrients?.[key];
            const target = targets[key];
            const percentage = Number.isFinite(value) ? (value / target) * 100 : null;
            return (
              <div key={key} className="min-w-0">
                <div className="mb-1 flex justify-between gap-2 text-xs">
                  <span className="truncate text-[var(--color-muted)]">{nutrientDefinitions[key].label}</span>
                  <span className="shrink-0 font-medium text-[var(--color-text)]">{percentage === null ? '—' : `${percentage.toFixed(0)}%`}</span>
                </div>
                {percentage !== null && (
                  <div
                    role="progressbar"
                    aria-label={`${nutrientDefinitions[key].label} target progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(percentage, 100)}
                  >
                    <ProgressBar value={percentage} height="h-2.5" />
                  </div>
                )}
                <p className="mt-1 text-right text-[10px] text-[var(--color-faint)]">
                  {Number.isFinite(value)
                    ? `${formatNutrient(value)} / ${formatNutrient(target)} ${nutrientDefinitions[key].unit}`
                    : `No intake data · target ${formatNutrient(target)} ${nutrientDefinitions[key].unit}`}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs text-[var(--color-muted)]">
          No macro targets set. Add optional targets to see progress here.
        </p>
      )}
    </section>
  );
}

function getMealNutrients(meal) {
  if (meal.nutrientSnapshot?.nutrientsPer100g) {
    return scaleNutrients(meal.nutrientSnapshot.nutrientsPer100g, meal.quantityGrams || 0);
  }
  return {
    calories: meal.calories,
    protein: meal.protein,
    carbs: meal.carbs,
    fat: meal.fat,
    fiber: null,
    sugar: null,
    saturatedFat: null,
    cholesterol: null,
    sodium: null,
    potassium: null,
    calcium: null,
    iron: null,
    magnesium: null,
    zinc: null,
    phosphorus: null,
    vitaminA: null,
    vitaminC: null,
    vitaminD: null,
    vitaminE: null,
    vitaminK: null,
    vitaminB1: null,
    vitaminB2: null,
    vitaminB3: null,
    vitaminB6: null,
    vitaminB12: null,
    folate: null,
  };
}

function formatLoggedTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

export default function FoodPage() {
  const queryClient = useQueryClient();
  const [activeDate, setActiveDate] = useState(localDateKey);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedFoodId, setSelectedFoodId] = useState(null);
  const [quantityGrams, setQuantityGrams] = useState('100');
  const [selectedMealType, setSelectedMealType] = useState('breakfast');
  const [loggedTime, setLoggedTime] = useState(localTime);
  const [manualFormOpen, setManualFormOpen] = useState(false);
  const [manualMeal, setManualMeal] = useState(emptyMeal);
  const [editingMeal, setEditingMeal] = useState(null);
  const [editQuantity, setEditQuantity] = useState('');
  const [viewingMeal, setViewingMeal] = useState(null);
  const [mealToDelete, setMealToDelete] = useState(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchText.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const nutritionQuery = useQuery({
    queryKey: ['food', 'nutrition-day', activeDate],
    queryFn: ({ signal }) => foodApi.getNutritionDay(activeDate, { signal }),
  });
  const waterQuery = useQuery({
    queryKey: ['food', 'water'],
    queryFn: ({ signal }) => foodApi.getWaterSummary({ signal }),
  });
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => settingsApi.getSettings({ signal }),
  });
  const searchQuery = useQuery({
    queryKey: ['food', 'search', debouncedSearch],
    queryFn: ({ signal }) => foodApi.searchFoods(debouncedSearch, { signal }),
    enabled: debouncedSearch.length >= 2,
    staleTime: 5 * 60 * 1000,
    placeholderData: (previous) => previous,
  });
  const detailsQuery = useQuery({
    queryKey: ['food', 'details', selectedFoodId],
    queryFn: ({ signal }) => foodApi.getFoodDetails(selectedFoodId, { signal }),
    enabled: Boolean(selectedFoodId),
    staleTime: 30 * 60 * 1000,
  });

  const invalidateFood = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['food', 'nutrition-day'] }),
    queryClient.invalidateQueries({ queryKey: ['food', 'meals'] }),
  ]);
  const addFoodMutation = useMutation({
    mutationFn: foodApi.logFood,
    onSuccess: async () => {
      await invalidateFood();
      setSuccessMessage('Food added to your daily log.');
    },
  });
  const updateMealMutation = useMutation({
    mutationFn: ({ id, data }) => foodApi.updateMeal(id, data),
    onSuccess: async () => {
      await invalidateFood();
      setEditingMeal(null);
      setSuccessMessage('Meal updated.');
    },
  });
  const deleteMealMutation = useMutation({
    mutationFn: foodApi.deleteMeal,
    onSuccess: async () => {
      await invalidateFood();
      setMealToDelete(null);
      setSuccessMessage('Meal deleted.');
    },
  });
  const logMealMutation = useMutation({
    mutationFn: foodApi.logMeal,
    onSuccess: async () => {
      await invalidateFood();
      setManualFormOpen(false);
      setManualMeal(emptyMeal);
      setSuccessMessage('Meal logged.');
    },
  });
  const logWaterMutation = useMutation({
    mutationFn: (amount) => foodApi.logWater(amount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['food', 'water'] }),
  });
  const targetMutation = useMutation({
    mutationFn: settingsApi.updateSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(['settings'], settings);
      setTargetsOpen(false);
      setSuccessMessage('Your nutrition targets were saved.');
    },
  });

  const dailyData = nutritionQuery.data || {};
  const meals = dailyData.meals || [];
  const totals = dailyData.totals || sumMealNutrients(meals);
  const targets = settingsQuery.data?.nutritionTargets || {};
  const selectedFood = detailsQuery.data;
  const searchIsCurrent = debouncedSearch.length >= 2 && searchText.trim() === debouncedSearch;
  const grams = Number(quantityGrams);
  const selectedNutrients = useMemo(() => (
    selectedFood ? scaleNutrients(selectedFood.nutrientsPer100g, Number.isFinite(grams) ? grams : 0) : {}
  ), [selectedFood, grams]);
  const totalWater = waterQuery.data?.totalWater || 0;
  const waterGoal = 2000;
  const foodError = addFoodMutation.error || updateMealMutation.error || deleteMealMutation.error || logMealMutation.error || targetMutation.error;
  const isToday = activeDate === localDateKey();

  const submitSelectedFood = (event) => {
    event.preventDefault();
    if (!selectedFood || !Number.isFinite(grams) || grams < 1 || grams > 5000) return;
    addFoodMutation.mutate({
      fdcId: selectedFood.fdcId,
      quantityGrams: grams,
      mealType: selectedMealType,
      loggedAt: toLocalDateTimeIso(activeDate, loggedTime),
      requestId: createRequestId(),
    });
  };

  const submitManualMeal = (event) => {
    event.preventDefault();
    if (!manualMeal.name.trim()) return;
    logMealMutation.mutate({
      ...manualMeal,
      name: manualMeal.name.trim(),
      loggedAt: toLocalDateTimeIso(activeDate, loggedTime),
    });
  };

  const openTargets = () => {
    setTargetDraft(Object.fromEntries(
      Object.entries(targets).map(([key, value]) => [key, String(value)])
    ));
    setTargetsOpen(true);
  };
  const saveTargets = (event) => {
    event.preventDefault();
    const nutritionTargets = Object.fromEntries(
      Object.entries(targetDraft)
        .filter(([, value]) => String(value).trim() !== '' && Number.isFinite(Number(value)))
        .map(([key, value]) => [key, Number(value)])
    );
    targetMutation.mutate({ nutritionTargets });
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-accent)]">FoodData Central</p>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--color-text)]">Nutrition</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Track food, nutrients, and hydration in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={openTargets}>Nutrition targets</Button>
          <Button type="button" onClick={() => setManualFormOpen(true)}>Log meal manually</Button>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full max-w-xs text-xs text-[var(--color-muted)]">
          Day
          <input
            type="date"
            value={activeDate}
            onChange={(event) => setActiveDate(event.target.value || localDateKey())}
            className={`${inputClass} mt-1`}
          />
        </label>
        {isToday && <span className="mb-2 rounded-full bg-[var(--color-accent)]/15 px-2.5 py-1 text-xs text-[var(--color-accent)]">Today</span>}
      </div>

      {(foodError || nutritionQuery.error || waterQuery.error || settingsQuery.error || searchQuery.error || detailsQuery.error) && (
        <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {getApiErrorMessage(
            foodError || nutritionQuery.error || waterQuery.error || settingsQuery.error || searchQuery.error || detailsQuery.error,
            'Could not load or update nutrition data.'
          )}
        </p>
      )}
      {successMessage && (
        <p role="status" className="rounded-[var(--radius-control)] bg-[var(--color-success)]/10 p-3 text-sm text-[var(--color-success)]">
          {successMessage}
          <button type="button" className="ml-3 underline" onClick={() => setSuccessMessage('')}>Dismiss</button>
        </p>
      )}

      <section className="rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-5" aria-busy={nutritionQuery.isFetching}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">Nutrient intake · {activeDate}</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Targets are optional and user-configured—not medical recommendations.</p>
          </div>
          {nutritionQuery.isFetching && <span role="status" className="text-xs text-[var(--color-muted)]">Refreshing…</span>}
        </div>
        {nutritionQuery.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-xl bg-[var(--color-surface-2)] motion-reduce:animate-none" />)}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {nutrientGroups.map((group) => (
              <article key={group.id} className="min-w-0 rounded-xl border border-[var(--color-line)] p-3 sm:p-4">
                <h3 className="mb-3 text-sm font-semibold text-[var(--color-text)]">{group.title}</h3>
                <NutrientRows
                  nutrients={totals}
                  targets={targets}
                  coverage={dailyData.coverage}
                  totalEntries={meals.length}
                  compact
                  keys={group.keys}
                />
              </article>
            ))}
          </div>
        )}
        {!nutritionQuery.isPending && <MacroTargetChart nutrients={totals} targets={targets} />}
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4 rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">Find a food</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Search USDA FoodData Central. Values are shown per 100 g, then scaled to your amount.</p>
          </div>
          <label className="block text-xs text-[var(--color-muted)]">
            Food name
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Try “oats”, “banana”, or a brand"
              className={`${inputClass} mt-1`}
              autoComplete="off"
            />
          </label>
          {searchText.trim().length > 0 && searchText.trim().length < 2 && (
            <p className="text-xs text-[var(--color-muted)]">Enter at least 2 characters to search.</p>
          )}
          {searchText.trim().length >= 2 && (!searchIsCurrent || searchQuery.isFetching) && <p role="status" className="text-xs text-[var(--color-muted)]">Searching foods…</p>}
          {searchIsCurrent && !searchQuery.isFetching && searchQuery.data?.length === 0 && (
            <p className="rounded-lg bg-[var(--color-surface-2)] p-3 text-sm text-[var(--color-muted)]">No foods found. Try a shorter or more general search.</p>
          )}
          {searchIsCurrent && !searchQuery.isFetching && searchQuery.data?.length > 0 && (
            <ul className="max-h-80 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-[var(--color-line)] p-1">
              {searchQuery.data.map((food) => (
                <li key={food.fdcId}>
                  <button
                    type="button"
                    className="min-h-14 w-full rounded-md px-3 py-2 text-left hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                    onClick={() => {
                      setSelectedFoodId(food.fdcId);
                      setQuantityGrams('100');
                    }}
                  >
                    <span className="block break-words text-sm font-medium text-[var(--color-text)]">{food.name}</span>
                    <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
                      {[food.category, food.dataType].filter(Boolean).join(' · ') || 'USDA food'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {searchText.trim().length < 2 && (
            <div className="rounded-lg border border-dashed border-[var(--color-line)] px-3 py-5 text-center text-sm text-[var(--color-muted)]">
              Search to choose a food and see its nutrients.
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">Today’s hydration</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Hydration continues to use the existing current-day tracker.</p>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-2xl font-semibold text-[var(--color-text)]">{(totalWater / 1000).toFixed(1)} L</span>
            <span className="text-sm text-[var(--color-muted)]">{totalWater} / {waterGoal} ml</span>
          </div>
          <ProgressBar value={totalWater} max={waterGoal} height="h-3" />
          <div className="flex flex-wrap gap-2">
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
              >+{amount} ml</Button>
            ))}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[var(--radius-popover)] border border-[var(--color-line)] bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">Food log</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">{meals.length} {meals.length === 1 ? 'entry' : 'entries'} · historical USDA snapshots are saved with each entry</p>
          </div>
          {nutritionQuery.isFetching && <span role="status" className="text-xs text-[var(--color-muted)]">Updating…</span>}
        </div>
        {nutritionQuery.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="h-16 animate-pulse rounded-lg bg-[var(--color-surface-2)] motion-reduce:animate-none" />)}
          </div>
        ) : meals.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-[var(--color-text)]">Nothing logged for this day yet</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Search for a food or log a meal manually to get started.</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-line)]">
            {mealTypes.map((mealType) => {
              const items = meals.filter((meal) => meal.mealType === mealType);
              if (!items.length) return null;
              return (
                <section key={mealType} aria-label={`${mealType} entries`}>
                  <h3 className="bg-[var(--color-surface-2)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)] sm:px-5">{mealType}</h3>
                  <ul className="divide-y divide-[var(--color-line)]">
                    {items.map((meal) => (
                      <li key={meal._id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setViewingMeal(meal)}>
                          <span className="block break-words text-sm font-medium text-[var(--color-text)]">{meal.name}</span>
                          <span className="mt-1 block text-xs text-[var(--color-muted)]">
                            {formatLoggedTime(meal.loggedAt)}
                            {meal.quantityGrams ? ` · ${formatNutrient(meal.quantityGrams)} g` : ' · Manual entry'}
                            {meal.foodCategory ? ` · ${meal.foodCategory}` : ''}
                          </span>
                        </button>
                        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                          <span className="text-xs text-[var(--color-muted)]">
                            {formatNutrient(meal.calories)} kcal · {formatNutrient(meal.protein)}P · {formatNutrient(meal.carbs)}C · {formatNutrient(meal.fat)}F
                          </span>
                          {meal.quantityGrams && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setEditingMeal(meal);
                                setEditQuantity(String(meal.quantityGrams));
                              }}
                            >Edit</Button>
                          )}
                          <Button type="button" variant="ghost" size="sm" onClick={() => setMealToDelete(meal)}>Delete</Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </section>

      <DetailPanel
        open={Boolean(selectedFoodId)}
        title={detailsQuery.isPending ? 'Loading food details' : selectedFood?.name || 'Food nutrients'}
        onClose={() => setSelectedFoodId(null)}
        footer={selectedFood && (
          <ProgressButton
            type="submit"
            form="add-usda-food-form"
            pending={addFoodMutation.isPending}
            pendingText="Adding food…"
            disabled={!Number.isFinite(grams) || grams < 1 || grams > 5000}
          >Add to food log</ProgressButton>
        )}
      >
        {detailsQuery.isPending ? (
          <div role="status" className="space-y-3">
            <p className="text-sm text-[var(--color-muted)]">Loading nutrient information…</p>
            <div className="h-24 animate-pulse rounded-xl bg-[var(--color-surface-2)] motion-reduce:animate-none" />
          </div>
        ) : selectedFood && (
          <form id="add-usda-food-form" onSubmit={submitSelectedFood} className="space-y-4">
            <p className="text-xs text-[var(--color-muted)]">
              {selectedFood.category || 'USDA food'}{selectedFood.dataType ? ` · ${selectedFood.dataType}` : ''} · Nutrients from USDA FoodData Central per 100 g.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-[var(--color-muted)]">
                Amount (grams)
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="5000"
                  step="any"
                  required
                  value={quantityGrams}
                  onChange={(event) => setQuantityGrams(event.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs text-[var(--color-muted)]">
                Meal
                <select value={selectedMealType} onChange={(event) => setSelectedMealType(event.target.value)} className={`${inputClass} mt-1`}>
                  {mealTypes.map((type) => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}
                </select>
              </label>
            </div>
            <p className="text-xs text-[var(--color-muted)]">Selected date: {activeDate} · logged at {loggedTime}</p>
            <label className="block text-xs text-[var(--color-muted)]">
              Entry time
              <input type="time" value={loggedTime} onChange={(event) => setLoggedTime(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">Nutrients for {formatNutrient(grams)} g</h3>
            <NutrientRows nutrients={selectedNutrients} />
          </form>
        )}
      </DetailPanel>

      <DetailPanel
        open={Boolean(viewingMeal)}
        title={viewingMeal?.name || 'Meal nutrients'}
        onClose={() => setViewingMeal(null)}
      >
        {viewingMeal && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--color-muted)]">
              {viewingMeal.quantityGrams
                ? `${formatNutrient(viewingMeal.quantityGrams)} g · saved food snapshot`
                : 'Manual meal entry · detailed micronutrients are unavailable'}
            </p>
            <NutrientRows nutrients={getMealNutrients(viewingMeal)} />
          </div>
        )}
      </DetailPanel>

      <DetailPanel
        open={Boolean(editingMeal)}
        title="Edit logged food"
        onClose={() => setEditingMeal(null)}
        footer={(
          <ProgressButton
            type="submit"
            form="edit-meal-form"
            pending={updateMealMutation.isPending}
            pendingText="Saving…"
          >Save changes</ProgressButton>
        )}
      >
        {editingMeal && (
          <form id="edit-meal-form" className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            updateMealMutation.mutate({
              id: editingMeal._id,
              data: { quantityGrams: Number(editQuantity) },
            });
          }}>
            <p className="break-words text-sm font-medium text-[var(--color-text)]">{editingMeal.name}</p>
            <label className="block text-xs text-[var(--color-muted)]">
              Amount (grams)
              <input type="number" min="1" max="5000" step="any" required value={editQuantity} onChange={(event) => setEditQuantity(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            <p className="text-xs text-[var(--color-muted)]">Every nutrient and the daily total will be recalculated from the saved USDA snapshot.</p>
          </form>
        )}
      </DetailPanel>

      <DetailPanel
        open={manualFormOpen}
        title="Log meal manually"
        onClose={() => setManualFormOpen(false)}
        footer={(
          <>
            <Button type="button" variant="secondary" onClick={() => setManualFormOpen(false)}>Cancel</Button>
            <ProgressButton type="submit" form="manual-meal-form" pending={logMealMutation.isPending} pendingText="Saving…">Save meal</ProgressButton>
          </>
        )}
      >
        <form id="manual-meal-form" onSubmit={submitManualMeal} className="space-y-4">
          <label className="block text-xs text-[var(--color-muted)]">
            Meal name
            <input autoFocus required maxLength={120} value={manualMeal.name} onChange={(event) => setManualMeal((current) => ({ ...current, name: event.target.value }))} placeholder="Meal name" className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-xs text-[var(--color-muted)]">
            Meal category
            <select value={manualMeal.mealType} onChange={(event) => setManualMeal((current) => ({ ...current, mealType: event.target.value }))} className={`${inputClass} mt-1`}>
              {mealTypes.map((type) => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['calories', 'Calories (kcal)'],
              ['protein', 'Protein (g)'],
              ['carbs', 'Carbohydrates (g)'],
              ['fat', 'Fat (g)'],
            ].map(([field, label]) => (
              <label key={field} className="text-xs text-[var(--color-muted)]">
                {label}
                <input type="number" min="0" step="any" value={manualMeal[field]} onChange={(event) => setManualMeal((current) => ({ ...current, [field]: event.target.value }))} className={`${inputClass} mt-1`} />
              </label>
            ))}
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-muted)]">
            <input type="checkbox" checked={manualMeal.isJunkFood} onChange={(event) => setManualMeal((current) => ({ ...current, isJunkFood: event.target.checked }))} className="h-4 w-4 accent-[var(--color-accent)]" />
            Mark as junk food
          </label>
          <label className="block text-xs text-[var(--color-muted)]">
            Entry time
            <input type="time" value={loggedTime} onChange={(event) => setLoggedTime(event.target.value)} className={`${inputClass} mt-1`} />
          </label>
        </form>
      </DetailPanel>

      <DetailPanel
        open={targetsOpen}
        title="Your optional nutrition targets"
        onClose={() => setTargetsOpen(false)}
        footer={(
          <>
            <Button type="button" variant="secondary" onClick={() => setTargetsOpen(false)}>Cancel</Button>
            <ProgressButton type="submit" form="nutrition-targets-form" pending={targetMutation.isPending} pendingText="Saving…">Save targets</ProgressButton>
          </>
        )}
      >
        <form id="nutrition-targets-form" onSubmit={saveTargets} className="space-y-5">
          <p className="text-sm text-[var(--color-muted)]">Enter only the values you want to track. Blank fields have no target; Shreeva does not supply or infer recommended daily allowances.</p>
          {nutrientGroups.map((group) => (
            <fieldset key={group.id} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">{group.title}</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {group.keys.map((key) => (
                  <label key={key} className="text-xs text-[var(--color-muted)]">
                    {nutrientDefinitions[key].label} ({nutrientDefinitions[key].unit})
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="any"
                      value={targetDraft[key] ?? ''}
                      onChange={(event) => setTargetDraft((current) => ({ ...current, [key]: event.target.value }))}
                      className={`${inputClass} mt-1`}
                      placeholder="No target"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="button" className="text-sm text-[var(--color-accent)] underline" onClick={() => setTargetDraft({})}>Clear all targets</button>
        </form>
      </DetailPanel>

      <ConfirmModal
        isOpen={Boolean(mealToDelete)}
        title="Delete food entry?"
        message={`Remove ${mealToDelete?.name || 'this entry'} from your food log?`}
        confirmText="Delete entry"
        loading={deleteMealMutation.isPending}
        error={deleteMealMutation.error ? getApiErrorMessage(deleteMealMutation.error, 'Could not delete the entry.') : undefined}
        onCancel={() => setMealToDelete(null)}
        onConfirm={() => deleteMealMutation.mutate(mealToDelete._id)}
      />
    </div>
  );
}
