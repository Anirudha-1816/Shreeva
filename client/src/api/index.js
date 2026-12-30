import api from './axios';
import { apiRequest } from './response';

// ==================== AUTH ====================
export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  signup: (data) => api.post('/auth/signup', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  uploadProfilePhoto: (file) => {
    const formData = new FormData();
    formData.append('photo', file);
    return api.put('/auth/me/profile-photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((response) => response.data.data.profilePhoto);
  },
  getProfilePhotoBlob: (config = {}) => api.get('/auth/me/profile-photo', {
    ...config,
    responseType: 'blob',
    headers: { ...config.headers, 'Cache-Control': 'no-store' },
  }).then((response) => response.data),
};

// ==================== DASHBOARD ====================
export const dashboardApi = {
  getSummary: (config = {}) => apiRequest(api.get('/dashboard', config)),
  getAnalytics: (range = '30d', config = {}) => apiRequest(api.get('/dashboard/analytics', {
    ...config,
    params: { ...config.params, range },
  })),
};

// ==================== TASKS ====================
export const tasksApi = {
  getAll: (params = {}, config = {}) => apiRequest(api.get('/tasks', { ...config, params })),
  getToday: (params = {}, config = {}) => apiRequest(api.get('/tasks/today', { ...config, params })),
  getOverdue: (config = {}) => apiRequest(api.get('/tasks/overdue', config)),
  getSchedulable: (search = '', config = {}) => apiRequest(
    api.get('/tasks/schedulable', { ...config, params: { search } })
  ),
  getById: (id, config = {}) => apiRequest(api.get(`/tasks/${id}`, config)),
  create: (data) => apiRequest(api.post('/tasks', data)),
  complete: (id) => apiRequest(api.patch(`/tasks/${id}/complete`)),
  update: (id, data) => apiRequest(api.put(`/tasks/${id}`, data)),
  delete: (id) => apiRequest(api.delete(`/tasks/${id}`)),
  getSubtasks: (taskId, config = {}) => apiRequest(api.get(`/tasks/${taskId}/subtasks`, config)),
  addSubtask: (taskId, data) => apiRequest(api.post(`/tasks/${taskId}/subtasks`, data)),
  updateSubtask: (taskId, subtaskId, data) => apiRequest(
    api.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, data)
  ),
  deleteSubtask: (taskId, subtaskId) => apiRequest(
    api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`)
  ),
};

// ==================== DAY PLANNING ====================
export const dayPlanningApi = {
  getTemplates: (config = {}) => apiRequest(api.get('/day-planning/templates', config)),
  createTemplate: (data) => apiRequest(api.post('/day-planning/templates', data)),
  updateTemplate: (id, data) => apiRequest(api.put(`/day-planning/templates/${id}`, data)),
  updateTemplateBlockDescription: (id, blockIndex, description) => apiRequest(
    api.put(`/day-planning/templates/${id}/blocks/${blockIndex}/description`, { description })
  ),
  deleteTemplate: (id) => apiRequest(api.delete(`/day-planning/templates/${id}`)),
  getPlan: (dateKey, config = {}) => apiRequest(
    api.get(`/day-planning/plans/${dateKey}`, config)
  ),
  createPlan: (data) => apiRequest(api.post('/day-planning/plans', data)),
  updatePlanBlockDescription: (dateKey, blockIndex, description) => apiRequest(
    api.put(`/day-planning/plans/${dateKey}/blocks/${blockIndex}/description`, { description })
  ),
  assignTask: (dateKey, blockIndex, taskId) => apiRequest(
    api.put(`/day-planning/plans/${dateKey}/blocks/${blockIndex}/task`, { taskId })
  ),
};

// ==================== HABITS ====================
export const habitsApi = {
  getAll: (config = {}) => apiRequest(api.get('/habits', config)),
  getTodaysCount: (config = {}) => apiRequest(api.get('/habits/today-count', config)),
  create: (data) => apiRequest(api.post('/habits', data)),
  log: (habitId, data = {}) => apiRequest(api.post(`/habits/${habitId}/log`, data)),
  update: (habitId, data) => apiRequest(api.put(`/habits/${habitId}`, data)),
  delete: (habitId) => apiRequest(api.delete(`/habits/${habitId}`)),
  deleteLog: (habitId, logId) => apiRequest(api.delete(`/habits/${habitId}/logs/${logId}`)),
};

// ==================== FINANCE ====================
export const financeApi = {
  // Transactions
  getTransactions: (params = {}, config = {}) => apiRequest(api.get('/finance/transactions', { ...config, params })),
  createTransaction: (data) => apiRequest(api.post('/finance/transactions', data)),
  getMonthlySummary: (params = {}, config = {}) => apiRequest(api.get('/finance/summary/monthly', { ...config, params })),

  // Categories
  getCategories: (type, config = {}) => apiRequest(api.get('/finance/categories', { ...config, params: { type } })),
  createCategory: (data) => apiRequest(api.post('/finance/categories', data)),

  // Budgets
  getBudgets: (period, config = {}) => apiRequest(api.get('/finance/budgets', { ...config, params: { period } })),
  createBudget: (data) => apiRequest(api.post('/finance/budgets', data)),
  getBudgetStatus: (categoryId, config = {}) => apiRequest(api.get(`/finance/budgets/${categoryId}/status`, config)),

  // Savings Goals
  getSavingsGoals: (config = {}) => apiRequest(api.get('/finance/savings', config)),
  createSavingsGoal: (data) => apiRequest(api.post('/finance/savings', data)),
  addToSavings: (goalId, amount) => apiRequest(api.post(`/finance/savings/${goalId}/add`, { amount })),

  // Export
  exportCSV: (params = {}) => apiRequest(api.get('/finance/export/csv', { params })),
};

// ==================== SLEEP ====================
export const sleepApi = {
  log: (data) => apiRequest(api.post('/sleep', data)),
  getHistory: (days = 30, config = {}) => apiRequest(api.get('/sleep/history', { ...config, params: { days } })),
  getWeeklySummary: (config = {}) => apiRequest(api.get('/sleep/weekly-summary', config)),
};

// ==================== FOOD / MEALS ====================
export const foodApi = {
  searchFoods: (query, config = {}) => apiRequest(api.get('/food/foods/search', {
    ...config,
    params: { ...config.params, q: query },
  })),
  getFoodDetails: (fdcId, config = {}) => apiRequest(api.get(`/food/foods/${fdcId}`, config)),
  getNutritionDay: (date, config = {}) => apiRequest(api.get('/food/nutrition/day', {
    ...config,
    params: { ...config.params, date },
  })),
  logFood: (data) => apiRequest(api.post('/food/meals/from-food', data)),
  updateMeal: (mealId, data) => apiRequest(api.patch(`/food/meals/${mealId}`, data)),
  deleteMeal: (mealId) => apiRequest(api.delete(`/food/meals/${mealId}`)),
  // Meals
  logMeal: (data) => apiRequest(api.post('/food/meals', data)),
  getMealsByDay: (date, config = {}) => apiRequest(api.get('/food/meals', { ...config, params: { date } })),
  toggleFavorite: (mealId) => apiRequest(api.patch(`/food/meals/${mealId}/favorite`)),

  // Water
  logWater: (amount) => apiRequest(api.post('/food/water', { amount })),
  getWaterSummary: (config = {}) => apiRequest(api.get('/food/water/summary', config)),
};

// ==================== SMOKING ====================
export const smokingApi = {
  initProfile: (mode, options) => apiRequest(api.post('/smoking/profile', { mode, options })),
  getProfile: (config = {}) => apiRequest(api.get('/smoking/profile', config)),
  logCigarette: (data) => apiRequest(api.post('/smoking/log', data)),
  logCraving: (data) => apiRequest(api.post('/smoking/craving', data)),
  getStats: (config = {}) => apiRequest(api.get('/smoking/stats', config)),
  updateProfile: (data) => apiRequest(api.put('/smoking/profile', data)),
  resetProgress: () => apiRequest(api.delete('/smoking/reset')),
};

// ==================== FITNESS ====================
export const fitnessApi = {
  getSplits: (config = {}) => apiRequest(api.get('/fitness/splits', config)),
  getPredefinedSplits: (config = {}) => apiRequest(api.get('/fitness/splits/predefined', config)),
  usePredefinedSplit: (predefinedId) => apiRequest(api.post(`/fitness/splits/predefined/${predefinedId}/use`)),
  createSplit: (data) => apiRequest(api.post('/fitness/splits', data)),
  updateSplit: (id, data) => apiRequest(api.put(`/fitness/splits/${id}`, data)),
  deleteSplit: (id) => apiRequest(api.delete(`/fitness/splits/${id}`)),
  setActiveSplit: (id) => apiRequest(api.patch(`/fitness/splits/${id}/active`)),
  getExercises: (config = {}) => apiRequest(api.get('/fitness/exercises', config)),
  searchExercises: (q, config = {}) => apiRequest(api.get('/fitness/exercises/search', { ...config, params: { q } })),
  createCustomExercise: (data) => apiRequest(api.post('/fitness/exercises', data)),
  logWorkout: (data) => apiRequest(api.post('/fitness/workouts', data)),
  getWorkoutHistory: (days = 30, config = {}) => apiRequest(api.get('/fitness/workouts', { ...config, params: { days } })),
  startWorkoutSession: (data) => apiRequest(api.post('/fitness/workouts/sessions', data)),
  getActiveWorkoutSession: (config = {}) => apiRequest(api.get('/fitness/workouts/sessions/active', config)),
  getWorkoutSessions: (days = 30, config = {}) => apiRequest(
    api.get('/fitness/workouts/sessions', { ...config, params: { days } })
  ),
  getWorkoutSession: (sessionId, config = {}) => apiRequest(
    api.get(`/fitness/workouts/sessions/${sessionId}`, config)
  ),
  updateWorkoutSession: (sessionId, data) => apiRequest(
    api.put(`/fitness/workouts/sessions/${sessionId}`, data)
  ),
  editCompletedWorkoutSession: (sessionId, data) => apiRequest(
    api.patch(`/fitness/workouts/sessions/${sessionId}`, data)
  ),
  finishWorkoutSession: (sessionId, data) => apiRequest(
    api.post(`/fitness/workouts/sessions/${sessionId}/finish`, data)
  ),
  skipWorkoutSession: (sessionId, data = {}) => apiRequest(
    api.post(`/fitness/workouts/sessions/${sessionId}/skip`, data)
  ),
  createSkippedWorkoutSession: (data) => apiRequest(
    api.post('/fitness/workouts/sessions/skipped', data)
  ),
  deleteWorkoutSession: (sessionId) => apiRequest(
    api.delete(`/fitness/workouts/sessions/${sessionId}`)
  ),
  deleteProgress: () => apiRequest(api.delete('/fitness/progress')),
  getSkippedWorkoutDays: (config = {}) => apiRequest(api.get('/fitness/workouts/skipped-days', config)),
  skipWorkoutDay: (data) => apiRequest(api.post('/fitness/workouts/skip', data)),
  skipWorkoutExercise: (data) => apiRequest(api.post('/fitness/workouts/skip-exercise', data)),
  recordBodyMetric: (data) => apiRequest(api.post('/fitness/metrics', data)),
  updateBodyMetric: (metricId, data) => apiRequest(api.put(`/fitness/metrics/${metricId}`, data)),
  getBodyMetrics: (days = 90, config = {}) => apiRequest(api.get('/fitness/metrics', { ...config, params: { days } })),
  uploadBodyMetricPhoto: (metricId, file) => {
    const formData = new FormData();
    formData.append('photo', file);
    return apiRequest(api.post(
      `/fitness/metrics/${metricId}/photo`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ));
  },
  getBodyMetricPhotos: (config = {}) => apiRequest(api.get('/fitness/metrics/photos', config)),
  getBodyMetricPhotoBlob: (metricId, config = {}) => api.get(
    `/fitness/metrics/${metricId}/photo`,
    {
      ...config,
      responseType: 'blob',
      headers: { ...config.headers, 'Cache-Control': 'no-store' },
    }
  ).then((response) => response.data),
  removeBodyMetricPhoto: (metricId) => apiRequest(
    api.delete(`/fitness/metrics/${metricId}/photo`)
  ),
  deleteBodyMetric: (metricId) => apiRequest(api.delete(`/fitness/metrics/${metricId}`)),
};

// ==================== JOURNAL ====================
export const journalApi = {
  createEntry: (data) => apiRequest(api.post('/journal', data)),
  getEntries: (params = {}, config = {}) => apiRequest(api.get('/journal', { ...config, params })),
  getMoodTrend: (days = 30, config = {}) => apiRequest(api.get('/journal/mood-trend', { ...config, params: { days } })),
  updateEntry: (id, data) => apiRequest(api.put(`/journal/${id}`, data)),
  deleteEntry: (id) => apiRequest(api.delete(`/journal/${id}`)),
  getTags: (config = {}) => apiRequest(api.get('/journal/tags', config)),
};

// ==================== GOALS ====================
export const goalsApi = {
  getAll: (params = {}, config = {}) => apiRequest(api.get('/goals', { ...config, params })),
  create: (data) => apiRequest(api.post('/goals', data)),
  getById: (id, config = {}) => apiRequest(api.get(`/goals/${id}`, config)),
  update: (id, data) => apiRequest(api.put(`/goals/${id}`, data)),
  delete: (id) => apiRequest(api.delete(`/goals/${id}`)),
  addMilestone: (id, data) => apiRequest(api.post(`/goals/${id}/milestones`, data)),
  completeMilestone: (id, milestoneId) => apiRequest(api.post(`/goals/${id}/milestones/${milestoneId}/complete`)),
};

// ==================== NOTES ====================
export const notesApi = {
  getAll: (params = {}, config = {}) => apiRequest(api.get('/notes', { ...config, params })),
  create: (data) => apiRequest(api.post('/notes', data)),
  update: (id, data) => apiRequest(api.put(`/notes/${id}`, data)),
  delete: (id) => apiRequest(api.delete(`/notes/${id}`)),
  pin: (id) => apiRequest(api.patch(`/notes/${id}/pin`)),
  unpin: (id) => apiRequest(api.patch(`/notes/${id}/unpin`)),
};

// ==================== QUESTS ====================
export const questsApi = {
  getDaily: (config = {}) => apiRequest(api.get('/quests/daily', config)),
  getWeeklyChallenge: (config = {}) => apiRequest(api.get('/quests/weekly', config)),
  complete: (questKey) => apiRequest(api.post(`/quests/${questKey}/complete`)),
};

// ==================== REVIEWS ====================
export const reviewsApi = {
  getDaily: (params = {}, config = {}) => apiRequest(api.get('/reviews/daily', { ...config, params })),
  createDaily: (data) => apiRequest(api.post('/reviews/daily', data)),
  updateDaily: (id, data) => apiRequest(api.put(`/reviews/daily/${id}`, data)),
  getWeekly: (params = {}, config = {}) => apiRequest(api.get('/reviews/weekly', { ...config, params })),
  createWeekly: (data) => apiRequest(api.post('/reviews/weekly', data)),
  updateWeekly: (id, data) => apiRequest(api.put(`/reviews/weekly/${id}`, data)),
};

// ==================== LEADERBOARD ====================
export const leaderboardApi = {
  getLeaderboard: (params = {}, config = {}) => apiRequest(api.get('/leaderboard', { ...config, params })),
  getUserRanking: (period = 'all_time', config = {}) => apiRequest(api.get('/leaderboard/me', { ...config, params: { period } })),
  getProfilePhotoBlob: (userId, config = {}) => api.get(
    `/leaderboard/users/${userId}/profile-photo`,
    {
      ...config,
      responseType: 'blob',
      headers: { ...config.headers, 'Cache-Control': 'no-store' },
    }
  ).then((response) => response.data),
};

// ==================== SETTINGS ====================
export const settingsApi = {
  getSettings: (config = {}) => apiRequest(api.get('/settings', config)),
  updateSettings: (data) => apiRequest(api.put('/settings', data)),
  toggleModule: (module, enabled) => apiRequest(api.patch(`/settings/modules/${module}`, { enabled })),
  exportData: () => apiRequest(api.get('/settings/export')),
  deleteAccount: () => apiRequest(api.delete('/settings')),
};

// ==================== PUSH REMINDERS ====================
export const pushReminderApi = {
  getConfiguration: (config = {}) => apiRequest(api.get('/push-reminders/configuration', config)),
  getSubscriptionStatus: (config = {}) => apiRequest(api.get('/push-reminders/subscription', config)),
  saveSubscription: (subscription) => apiRequest(api.post('/push-reminders/subscription', subscription)),
  removeSubscription: (endpoint) => apiRequest(api.delete('/push-reminders/subscription', {
    data: endpoint ? { endpoint } : {},
  })),
};