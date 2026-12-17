import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { foodApi } from '../../api';
import { getApiErrorMessage } from '../../api/response';
import { Card } from '../../Components/Card';
import { Button } from '../../Components/Button';
import { Input } from '../../Components/Input';
import { EmptyState } from '../../Components/EmptyState';
import { ProgressBar } from '../../Components/ProgressBar';

export default function FoodPage() {
  const queryClient = useQueryClient();
  const [activeDate, setActiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [showMealForm, setShowMealForm] = useState(false);
  const [newMeal, setNewMeal] = useState({
    name: '',
    mealType: 'breakfast',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    isJunkFood: false,
  });

  const { data: meals = [], isPending: mealsPending, error: mealsError, refetch: refetchMeals } = useQuery({
    queryKey: ['food', 'meals', activeDate],
    queryFn: ({ signal }) => foodApi.getMealsByDay(activeDate, { signal }),
  });

  const { data: waterSummary, isPending: waterPending, error: waterError, refetch: refetchWater } = useQuery({
    queryKey: ['food', 'water'],
    queryFn: ({ signal }) => foodApi.getWaterSummary({ signal }),
  });

  const logMealMutation = useMutation({
    mutationFn: foodApi.logMeal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['food', 'meals'] });
      setShowMealForm(false);
      setNewMeal({ name: '', mealType: 'breakfast', calories: '', protein: '', carbs: '', fat: '', isJunkFood: false });
    },
  });

  const logWaterMutation = useMutation({
    mutationFn: (amount) => foodApi.logWater(amount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['food', 'water'] }),
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: (id) => foodApi.toggleFavorite(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['food', 'meals'] });
    },
  });

  const totalCalories = meals.reduce((sum, m) => sum + (m.calories || 0), 0);
  const totalProtein = meals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const totalCarbs = meals.reduce((sum, m) => sum + (m.carbs || 0), 0);
  const totalFat = meals.reduce((sum, m) => sum + (m.fat || 0), 0);
  const totalWater = waterSummary?.totalWater || 0;
  const waterGoal = 2000; // ml

  const mealTypeIcons = {
    breakfast: '🍳',
    lunch: '🥗',
    dinner: '🍲',
    snack: '🥪',
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-white">Nutrition</h1>
          <p className="text-[var(--color-muted)] text-sm mt-1">Track meals, macros & hydration</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowMealForm(true)} variant="primary">Log Meal</Button>
        </div>
      </header>

      {(mealsError || waterError) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {mealsError && <span>{getApiErrorMessage(mealsError, 'Meals could not be loaded.')}</span>}
          {waterError && <span className="ml-2">{getApiErrorMessage(waterError, 'Water summary could not be loaded.')}</span>}
          {mealsError && <button className="ml-2 underline" onClick={() => refetchMeals()}>Retry meals</button>}
          {waterError && <button className="ml-2 underline" onClick={() => refetchWater()}>Retry water</button>}
        </p>
      )}
      {(logMealMutation.error || logWaterMutation.error || toggleFavoriteMutation.error) && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {(logMealMutation.error || logWaterMutation.error || toggleFavoriteMutation.error).response?.data?.message || 'Could not update nutrition data'}
        </p>
      )}

      {/* Date selector */}
      <div className="flex items-center gap-3">
        <input
          type="date"
          value={activeDate}
          onChange={(e) => setActiveDate(e.target.value)}
          className="bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-1.5 text-sm text-white"
        />
        {activeDate === new Date().toISOString().split('T')[0] && (
          <span className="text-xs bg-[var(--color-accent)]/10 text-[var(--color-accent)] px-2 py-1 rounded">Today</span>
        )}
      </div>

      {/* Macro summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="p-3 text-center">
          <div className="text-xs text-[var(--color-muted)]">Calories</div>
          <div className="text-xl font-bold font-display text-white mt-1">{totalCalories}</div>
          <div className="text-[10px] text-[var(--color-faint)]">kcal</div>
        </Card>
        <Card className="p-3 text-center">
          <div className="text-xs text-[var(--color-muted)]">Protein</div>
          <div className="text-xl font-bold font-display text-[var(--color-accent)] mt-1">{totalProtein}g</div>
          <div className="text-[10px] text-[var(--color-faint)]">Target: ~150g</div>
        </Card>
        <Card className="p-3 text-center">
          <div className="text-xs text-[var(--color-muted)]">Carbs</div>
          <div className="text-xl font-bold font-display text-white mt-1">{totalCarbs}g</div>
          <div className="text-[10px] text-[var(--color-faint)]">Target: ~200g</div>
        </Card>
        <Card className="p-3 text-center">
          <div className="text-xs text-[var(--color-muted)]">Fat</div>
          <div className="text-xl font-bold font-display text-white mt-1">{totalFat}g</div>
          <div className="text-[10px] text-[var(--color-faint)]">Target: ~60g</div>
        </Card>
        <Card className="p-3 text-center col-span-2 md:col-span-1">
          <div className="text-xs text-[var(--color-muted)]">Water</div>
          <div className="text-xl font-bold font-display text-[var(--color-success)] mt-1">{waterPending ? '…' : `${(totalWater / 1000).toFixed(1)}L`}</div>
          <div className="text-[10px] text-[var(--color-faint)]">of {(waterGoal / 1000).toFixed(1)}L goal</div>
        </Card>
      </div>

      {/* Water tracker */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="font-medium text-white flex items-center gap-2">💧 Daily Hydration</span>
          <span className="text-sm text-[var(--color-muted)]">{totalWater} / {waterGoal} ml</span>
        </div>
        <ProgressBar value={totalWater} max={waterGoal} color="var(--color-success)" height="h-3" />
        <div className="flex gap-2 mt-3">
          {[250, 500, 750].map((amt) => (
            <Button
              key={amt}
              onClick={() => logWaterMutation.mutate(amt)}
              disabled={logWaterMutation.isPending}
              variant="secondary"
              size="sm"
            >
              +{amt}ml
            </Button>
          ))}
        </div>
      </Card>

      {/* Add meal modal/card */}
      {showMealForm && (
        <Card className="p-4">
          <h3 className="font-medium mb-3">Log Meal</h3>
          <form onSubmit={(e) => { e.preventDefault(); if (newMeal.name) logMealMutation.mutate(newMeal); }} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Meal Name"
                placeholder="e.g. Chicken breast with rice"
                value={newMeal.name}
                onChange={(e) => setNewMeal({ ...newMeal, name: e.target.value })}
                required
              />
              <div>
                <label className="block text-xs text-[var(--color-muted)] uppercase tracking-wider mb-1">Meal Type</label>
                <select
                  value={newMeal.mealType}
                  onChange={(e) => setNewMeal({ ...newMeal, mealType: e.target.value })}
                  className="w-full bg-[var(--color-surface-2)] border border-[var(--color-line)] rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="breakfast">🍳 Breakfast</option>
                  <option value="lunch">🥗 Lunch</option>
                  <option value="dinner">🍲 Dinner</option>
                  <option value="snack">🥪 Snack</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <Input
                label="Calories"
                type="number"
                placeholder="kcal"
                value={newMeal.calories}
                onChange={(e) => setNewMeal({ ...newMeal, calories: Number(e.target.value) || '' })}
              />
              <Input
                label="Protein (g)"
                type="number"
                placeholder="g"
                value={newMeal.protein}
                onChange={(e) => setNewMeal({ ...newMeal, protein: Number(e.target.value) || '' })}
              />
              <Input
                label="Carbs (g)"
                type="number"
                placeholder="g"
                value={newMeal.carbs}
                onChange={(e) => setNewMeal({ ...newMeal, carbs: Number(e.target.value) || '' })}
              />
              <Input
                label="Fat (g)"
                type="number"
                placeholder="g"
                value={newMeal.fat}
                onChange={(e) => setNewMeal({ ...newMeal, fat: Number(e.target.value) || '' })}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={newMeal.isJunkFood}
                onChange={(e) => setNewMeal({ ...newMeal, isJunkFood: e.target.checked })}
                className="w-4 h-4 accent-[var(--color-danger)]"
              />
              <span>Mark as junk/cheat food</span>
            </label>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={logMealMutation.isPending || !newMeal.name}>
                {logMealMutation.isPending ? 'Logging...' : 'Log Meal'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowMealForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {mealsPending ? (
        <p className="text-center py-8 text-[var(--color-muted)]">Loading meals...</p>
      ) : mealsError ? null : (
      <div className="space-y-4">
        {['breakfast', 'lunch', 'dinner', 'snack'].map((type) => {
          const typeMeals = meals.filter(m => m.mealType === type);
          return (
            <div key={type}>
              <h3 className="font-medium text-sm text-[var(--color-muted)] uppercase tracking-wider mb-2 flex items-center gap-2">
                <span>{mealTypeIcons[type]}</span>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </h3>
              {typeMeals.length === 0 ? (
                <div className="p-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-xs text-[var(--color-faint)]">
                  No {type} logged
                </div>
              ) : (
                <div className="space-y-2">
                  {typeMeals.map((meal) => (
                    <Card key={meal._id} className="p-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleFavoriteMutation.mutate(meal._id)}
                          className="text-sm hover:scale-110 transition-transform"
                          title="Toggle favorite"
                        >
                          {meal.isFavorite ? '⭐' : '☆'}
                        </button>
                        <div>
                          <p className="font-medium text-sm text-white flex items-center gap-2">
                            {meal.name}
                            {meal.isJunkFood && <span className="text-[10px] bg-[var(--color-danger)]/20 text-[var(--color-danger)] px-1.5 py-0.5 rounded">Junk</span>}
                          </p>
                          <p className="text-xs text-[var(--color-muted)]">
                            {meal.calories > 0 && `${meal.calories} kcal`}
                            {meal.protein > 0 && ` • P: ${meal.protein}g`}
                            {meal.carbs > 0 && ` • C: ${meal.carbs}g`}
                            {meal.fat > 0 && ` • F: ${meal.fat}g`}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}