import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { useAuth } from './features/auth/AuthContext';
import DashboardLayout from './features/layout/DashboardLayout';
import { RouteLoading } from './Components/RouteLoading';

const Login = lazy(() => import('./features/auth/pages/Login'));
const Signup = lazy(() => import('./features/auth/pages/Signup'));

// Dashboard pages
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'));
const TasksPage = lazy(() => import('./features/tasks/TasksPage'));
const ManageYourDayPage = lazy(() => import('./features/dayPlanning/ManageYourDayPage'));
const HabitsPage = lazy(() => import('./features/habits/HabitsPage'));
const FinancePage = lazy(() => import('./features/finance/FinancePage'));
const FitnessPage = lazy(() => import('./features/fitness/FitnessPage'));
const FoodPage = lazy(() => import('./features/food/FoodPage'));
const SleepPage = lazy(() => import('./features/sleep/SleepPage'));
const SmokingPage = lazy(() => import('./features/smoking/SmokingPage'));
const JournalPage = lazy(() => import('./features/journal/JournalPage'));
const NotesPage = lazy(() => import('./features/notes/NotesPage'));
const GoalsPage = lazy(() => import('./features/goals/GoalsPage'));
const QuestsPage = lazy(() => import('./features/quests/QuestsPage'));
const ReviewsPage = lazy(() => import('./features/reviews/ReviewsPage'));
const LeaderboardPage = lazy(() => import('./features/leaderboard/LeaderboardPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));

function ProtectedRoute({ children }) {
  const { user, loading, authCheckError, retryAuth } = useAuth();

  if (loading || authCheckError) {
    return (
      <AuthRouteStatus loading={loading} retryAuth={retryAuth} />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function PublicRoute({ children }) {
  const { user, loading, authCheckError, retryAuth } = useAuth();

  if (loading || authCheckError) {
    return (
      <AuthRouteStatus loading={loading} retryAuth={retryAuth} />
    );
  }

  if (user) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return children;
}

function AuthRouteStatus({ loading, retryAuth }) {
  return (
    <div className="min-h-[100dvh] bg-[var(--color-ink)] flex flex-col items-center justify-center gap-4 text-[var(--color-muted)]">
      {loading ? (
        <div className="w-8 h-8 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          <p role="alert">Could not verify your session. Check your connection and try again.</p>
          <button
            type="button"
            className="text-[var(--color-accent)] underline"
            onClick={retryAuth}
          >
            Retry
          </button>
        </>
      )}
    </div>
  );
}

function StartupGate({ children }) {
  const { loading } = useAuth();
  const [minimumTimeElapsed, setMinimumTimeElapsed] = useState(false);
  const [startupComplete, setStartupComplete] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinimumTimeElapsed(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loading && minimumTimeElapsed) {
      setStartupComplete(true);
    }
  }, [loading, minimumTimeElapsed]);

  useEffect(() => {
    if (!startupComplete) return undefined;

    const startupScreen = document.getElementById('startup-splash');
    if (!startupScreen) return undefined;

    startupScreen.classList.add('splash-hidden');
    const timer = window.setTimeout(() => startupScreen.remove(), 350);
    return () => window.clearTimeout(timer);
  }, [startupComplete]);

  if (!startupComplete) return null;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <StartupGate>
        <div className="min-h-[100dvh] bg-[var(--color-ink)]">
          <Suspense
            fallback={(
              <RouteLoading />
            )}
          >
            <Routes>
              <Route path="/" element={
                <PublicRoute>
                  <Navigate to="/login" replace />
                </PublicRoute>
              } />
              <Route path="/login" element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              } />
              <Route path="/signup" element={
                <PublicRoute>
                  <Signup />
                </PublicRoute>
              } />
              {/* Legacy redirect */}
              <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />

              {/* App routes with sidebar layout */}
              <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
                <Route path="/app/dashboard" element={<Dashboard />} />
                <Route path="/app/tasks" element={<TasksPage />} />
                <Route path="/app/tasks/:taskId" element={<TasksPage />} />
                <Route path="/app/day-planning" element={<ManageYourDayPage />} />
                <Route path="/app/habits" element={<HabitsPage />} />
                <Route path="/app/finance" element={<FinancePage />} />
                <Route path="/app/fitness" element={<FitnessPage />} />
                <Route path="/app/food" element={<FoodPage />} />
                <Route path="/app/sleep" element={<SleepPage />} />
                <Route path="/app/smoking" element={<SmokingPage />} />
                <Route path="/app/journal" element={<JournalPage />} />
                <Route path="/app/notes" element={<NotesPage />} />
                <Route path="/app/goals" element={<GoalsPage />} />
                <Route path="/app/quests" element={<QuestsPage />} />
                <Route path="/app/reviews" element={<ReviewsPage />} />
                <Route path="/app/leaderboard" element={<LeaderboardPage />} />
                <Route path="/app/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </StartupGate>
    </BrowserRouter>
  );
}