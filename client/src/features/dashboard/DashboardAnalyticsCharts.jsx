import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import ChartCard from './ChartCard';
import {
  displayBodyMeasurement,
  displayBodyWeight,
  formatPeriodLabel,
  getDominantLabel,
  getHabitHeatmapCells,
  getPlausibleBodyWeightRows,
  hasPositiveValue,
  sumValues,
} from './dashboardAnalytics';
import { formatCurrency } from '../../utils/formatCurrency';

const chartColors = [
  'var(--color-accent)',
  'var(--color-success)',
  'var(--color-warning)',
  'var(--color-info)',
  'var(--color-danger)',
  'var(--color-muted)',
];

const numberFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const formatNumber = (value) => numberFormatter.format(Number(value) || 0);

function ChartTooltip({ active, payload, label, bucketUnit, currency = false, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="app-analytics-tooltip">
      {label && <div className="mb-1 text-xs text-[var(--color-muted)]">{formatPeriodLabel(label, bucketUnit)}</div>}
      {payload.map((item) => (
        <div key={item.dataKey || item.name} className="flex items-center justify-between gap-5 text-xs">
          <span>{item.name}</span>
          <strong className="font-medium text-[var(--color-text)]">
            {currency ? formatCurrency(item.value) : `${formatNumber(item.value)}${unit ? ` ${unit}` : ''}`}
          </strong>
        </div>
      ))}
    </div>
  );
}

function ChartFrame({ children, label }) {
  return (
    <div className="app-analytics-chart" role="group" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function DonutChart({ data, label, bucketUnit, currency = false, unit = '', reduceMotion }) {
  return (
    <ChartFrame label={label}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={2} isAnimationActive={!reduceMotion}>
          {data.map((slice, index) => (
            <Cell key={slice.name} fill={slice.color || chartColors[index % chartColors.length]} />
          ))}
        </Pie>
        <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} currency={currency} unit={unit} />} />
        <Legend verticalAlign="bottom" height={34} />
      </PieChart>
    </ChartFrame>
  );
}

function ActivityBars({ data, bucketUnit, dataKey = 'value', name = 'Completed', unit = 'items', reduceMotion }) {
  return (
    <ChartFrame label={`${name} by ${bucketUnit}`}>
      <BarChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="var(--color-line)" vertical={false} />
        <XAxis
          dataKey="key"
          tickFormatter={(key) => formatPeriodLabel(key, bucketUnit)}
          tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          minTickGap={20}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={34}
        />
        <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} unit={unit} />} />
        <Legend />
        <Bar dataKey={dataKey} name={name} fill="var(--color-accent)" radius={[4, 4, 0, 0]} isAnimationActive={!reduceMotion} />
      </BarChart>
    </ChartFrame>
  );
}

// function CashFlowChart({ data, bucketUnit, reduceMotion }) {
//   return (
//     <ChartFrame label={`Income and expenses by ${bucketUnit}`}>
//       <BarChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
//         <CartesianGrid stroke="var(--color-line)" vertical={false} />
//         <XAxis dataKey="key" tickFormatter={(key) => formatPeriodLabel(key, bucketUnit)} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
//         <YAxis tickFormatter={(value) => formatCurrency(value)} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={66} />
//         <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} currency />} />
//         <Legend />
//         <Bar dataKey="income" name="Income" fill="var(--color-success)" radius={[4, 4, 0, 0]} isAnimationActive={!reduceMotion} />
//         <Bar dataKey="expense" name="Expenses" fill="var(--color-warning)" radius={[4, 4, 0, 0]} isAnimationActive={!reduceMotion} />
//       </BarChart>
//     </ChartFrame>
//   );
// }

// function TrendChart({ data, bucketUnit, metric = 'value', unit, label, color = 'var(--color-accent)', reduceMotion }) {
//   return (
//     <ChartFrame label={`${label} over time, in ${unit}`}>
//       <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
//         <CartesianGrid stroke="var(--color-line)" vertical={false} />
//         <XAxis dataKey="key" tickFormatter={(key) => formatPeriodLabel(key, bucketUnit)} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
//         <YAxis tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
//         <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} unit={unit} />} />
//         <Legend />
//         <Line type="monotone" dataKey={metric} name={label} stroke={color} strokeWidth={2} dot={false} isAnimationActive={!reduceMotion} />
//       </LineChart>
//     </ChartFrame>
//   );
// }

function MeasurementTrendChart({ data, bucketUnit, unit, reduceMotion }) {
  const metrics = [
    ['chest', 'Chest', chartColors[0]],
    ['waist', 'Waist', chartColors[1]],
    ['hips', 'Hips', chartColors[2]],
    ['arms', 'Arms', chartColors[3]],
    ['legs', 'Legs', chartColors[4]],
  ].filter(([key]) => data.some((row) => Number.isFinite(row[key])));

  return (
    <ChartFrame label={`Body measurements over time, in ${unit}`}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="var(--color-line)" vertical={false} />
        <XAxis dataKey="key" tickFormatter={(key) => formatPeriodLabel(key, bucketUnit)} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
        <YAxis tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} unit={unit} />} />
        <Legend />
        {metrics.map(([key, name, color]) => (
          <Line key={key} type="monotone" dataKey={key} name={name} stroke={color} strokeWidth={2} dot={false} isAnimationActive={!reduceMotion} />
        ))}
      </LineChart>
    </ChartFrame>
  );
}

function HabitHeatmap({ days }) {
  const cells = getHabitHeatmapCells(days);
  const maxCount = Math.max(1, ...days.map((day) => Number(day.count) || 0));
  const weeks = Math.ceil(cells.length / 7);
  return (
    <div className="app-habit-heatmap-wrap">
      <div
        className="app-habit-heatmap"
        style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}
        role="group"
        aria-label="Habit log consistency by day"
      >
        {cells.map((day) => {
          const intensity = day.isPadding ? 0 : Math.ceil((day.count / maxCount) * 4);
          return (
            <span
              key={day.key}
              className={`app-habit-heatmap-cell${day.isPadding ? ' is-padding' : ''}`}
              data-intensity={intensity}
              title={day.isPadding ? undefined : `${day.key}: ${day.count} habit${day.count === 1 ? '' : 's'} logged`}
              aria-label={day.isPadding ? undefined : `${day.key}: ${day.count} habit${day.count === 1 ? '' : 's'} logged`}
              aria-hidden={day.isPadding ? 'true' : undefined}
            />
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-[var(--color-muted)]" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => <span key={level} className="app-habit-heatmap-cell" data-intensity={level} />)}
        <span>More</span>
      </div>
    </div>
  );
}

function SavingsProgress({ goals }) {
  return (
    <div className="space-y-4">
      {goals.map((goal, index) => {
        const progress = goal.targetAmount > 0
          ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100)
          : 0;
        return (
          <div key={`${goal.name}-${index}`}>
            <div className="mb-1 flex justify-between gap-3 text-xs">
              <span className="truncate text-[var(--color-text)]">{goal.name}</span>
              <span className="shrink-0 text-[var(--color-muted)]">{formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)}</span>
            </div>
            <div className="app-savings-track" role="progressbar" aria-label={`${goal.name} savings progress`} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MetricCountCard({ title, count, label, actionTo, actionLabel, takeaway }) {
  return (
    <ChartCard title={title} unit={label} takeaway={takeaway} empty={!count} actionTo={actionTo} actionLabel={actionLabel}>
      <div className="app-analytics-count">{count}</div>
    </ChartCard>
  );
}

function AnalyticsSection({ title, subtitle, className = '', children }) {
  return (
    <section className="app-analytics-section" aria-label={title}>
      <div className="app-analytics-section-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      <div className={`grid min-w-0 grid-cols-1 gap-4 ${className}`}>
        {children}
      </div>
    </section>
  );
}

export default function DashboardAnalyticsCharts({ data }) {
  const reduceMotion = useReducedMotion();
  const { charts, range } = data;
  const bucketUnit = range.bucketUnit;
  const tasksTotal = sumValues(charts.tasks?.status || [], 'value');
  const questTotal = sumValues(charts.quests?.todayStatus || [], 'value');
  const cashFlow = charts.finance?.cashFlow || [];
  const income = sumValues(cashFlow, 'income');
  const expenses = sumValues(cashFlow, 'expense');
  const categories = charts.finance?.expensesByCategory || [];
  const completedTasks = sumValues(charts.tasks?.completedByPeriod || []);
  const completedQuests = sumValues(charts.quests?.completedByPeriod || []);
  const workouts = charts.fitness?.workoutsByPeriod || [];
  const bodyMetrics = charts.fitness?.bodyMetrics || [];
  const isImperial = range.units === 'imperial';
  const weightUnit = isImperial ? 'lb' : 'kg';
  const measurementUnit = isImperial ? 'in' : 'cm';
  const bodyWeightReview = getPlausibleBodyWeightRows(bodyMetrics);
  const bodyWeightOutliers = bodyWeightReview.outliers
    .map((row) => displayBodyWeight(row.weight, range.units))
    .filter((value) => value !== null);
  const bodyWeight = bodyWeightReview.valid
    .map((row) => ({ ...row, weight: displayBodyWeight(row.weight, range.units) }));
  const bodyMeasurements = bodyMetrics.map((row) => ({
    ...row,
    ...Object.fromEntries(['chest', 'waist', 'hips', 'arms', 'legs'].map((key) => [
      key,
      displayBodyMeasurement(row[key], range.units),
    ])),
  })).filter((row) => (
    ['chest', 'waist', 'hips', 'arms', 'legs'].some((key) => Number.isFinite(row[key]))
  ));
  const moods = (charts.journal?.moods || []).map(({ mood, count }) => ({ name: mood, value: count }));
  const habitDays = charts.habits?.dailyConsistency || [];

  return (
    <section aria-label="Analytics" className="space-y-6">
      {charts.finance && (
        <AnalyticsSection
          title="Money & savings"
          subtitle="Your finance picture for the selected period"
          className="md:grid-cols-2"
        >
        {charts.finance && (
          <>
            <ChartCard
              title="Expenses by category"
              unit="Share of spending · INR"
              takeaway={categories.length ? `${getDominantLabel(categories, 'name', 'amount')} is your largest spending category.` : null}
              empty={!categories.length}
              actionTo="/app/finance"
              actionLabel="Add an expense"
            >
              <DonutChart data={categories.map(({ name, amount, color }) => ({ name, value: amount, color }))} label="Expenses by category in Indian rupees" bucketUnit={bucketUnit} currency reduceMotion={reduceMotion} />
            </ChartCard>
           
           
          </>
        )}
        </AnalyticsSection>
      )}

      {charts.fitness && (
        <AnalyticsSection
          title="Fitness & body"
          subtitle="Workout activity and recorded measurements"
          className="md:grid-cols-2"
        >
        {charts.fitness && (
          <>
            <ChartCard
              title="Workouts completed"
              unit="Workouts · grouped by period"
              takeaway={`${sumValues(workouts)} completed workout${sumValues(workouts) === 1 ? '' : 's'} in this period.`}
              empty={!hasPositiveValue(workouts)}
              actionTo="/app/fitness"
              actionLabel="Log a workout"
            >
              <ActivityBars data={workouts} bucketUnit={bucketUnit} name="Workouts" unit="workouts" reduceMotion={reduceMotion} />
            </ChartCard>
           
            <ChartCard
              title="Body measurements"
              unit={`${measurementUnit} · recorded body metrics`}
              takeaway={bodyMeasurements.length ? 'Measurements show recorded values only; gaps are left unfilled.' : null}
              empty={!bodyMeasurements.length}
              actionTo="/app/fitness"
              actionLabel="Record measurements"
              className="xl:col-span-2"
            >
              <MeasurementTrendChart data={bodyMeasurements} bucketUnit={bucketUnit} unit={measurementUnit} reduceMotion={reduceMotion} />
            </ChartCard>
          </>
        )}
        </AnalyticsSection>
      )}

      {charts.habits && (
        <AnalyticsSection
          title="Habits"
          subtitle="Consistency across the selected period"
          className="md:grid-cols-2"
        >
        {charts.habits && (
          <>
            <ChartCard
              title="Habit consistency"
              unit="Days with logs vs. days without logs"
              takeaway={`${charts.habits.daysWithLogs} of ${charts.habits.totalDays} days had habit logs in this period.`}
              empty={!charts.habits.daysWithLogs}
              actionTo="/app/habits"
              actionLabel="Log a habit"
            >
              <DonutChart
                data={[
                  { name: 'Days with logs', value: charts.habits.daysWithLogs },
                  ...(charts.habits.daysWithoutLogs ? [{ name: 'Days without logs', value: charts.habits.daysWithoutLogs }] : []),
                ]}
                label="Habit log days compared with days without logs"
                bucketUnit={bucketUnit}
                unit="days"
                reduceMotion={reduceMotion}
              />
            </ChartCard>
            <ChartCard
              title="Daily habit activity"
              unit="Number of distinct habits logged per day"
              takeaway={`${charts.habits.dailyConsistency.filter((day) => day.count > 0).length} active days shown in this heatmap.`}
              empty={!charts.habits.daysWithLogs}
              actionTo="/app/habits"
              actionLabel="Log a habit"
              className="xl:col-span-2"
            >
              <HabitHeatmap days={habitDays} />
            </ChartCard>
          </>
        )}
        </AnalyticsSection>
      )}

      {(charts.tasks || charts.quests) && (
        <AnalyticsSection
          title="Tasks & quests"
          subtitle="Today and your completion activity"
          className="md:grid-cols-2"
        >
        {charts.tasks && (
          <>
            <ChartCard
              title="Task status"
              unit="Tasks created in the selected period"
              takeaway={`${charts.tasks.status[0].value} of ${tasksTotal} tasks created in this period are currently marked done.`}
              empty={!tasksTotal}
              actionTo="/app/tasks"
              actionLabel="Create a task"
            >
              <DonutChart data={charts.tasks.status} label="Task status, done compared with pending" bucketUnit={bucketUnit} unit="tasks" reduceMotion={reduceMotion} />
            </ChartCard>
            
          </>
        )}

        {charts.quests && (
          <>
            <ChartCard
              title="Today’s quests"
              unit="Completed vs. pending quests"
              takeaway={questTotal ? `${charts.quests.todayStatus[0].value} of ${questTotal} quests completed today.` : null}
              empty={!questTotal}
              actionTo="/app/quests"
              actionLabel="View quests"
            >
              <DonutChart data={charts.quests.todayStatus} label="Today's quests, completed compared with pending" bucketUnit={bucketUnit} unit="quests" reduceMotion={reduceMotion} />
            </ChartCard>
            
          </>
        )}
        </AnalyticsSection>
      )}

      <AnalyticsSection
        title="Experience"
        subtitle="XP earned over the selected period"
        className="grid-cols-1"
      >
        <ChartCard
          title="XP earned"
          unit="XP · grouped by period"
          takeaway={`${sumValues(charts.xp.earnedByPeriod)} XP earned during the selected period.`}
          empty={!hasPositiveValue(charts.xp.earnedByPeriod)}
          actionTo="/app/quests"
          actionLabel="View quests"
          className="xl:col-span-2"
        >
          <ChartFrame label={`XP earned by ${bucketUnit}`}>
            <AreaChart data={charts.xp.earnedByPeriod} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-line)" vertical={false} />
              <XAxis dataKey="key" tickFormatter={(key) => formatPeriodLabel(key, bucketUnit)} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<ChartTooltip bucketUnit={bucketUnit} unit="XP" />} />
              <Area type="monotone" dataKey="value" name="XP earned" stroke="var(--color-accent)" fill="var(--color-accent)" fillOpacity={0.16} isAnimationActive={!reduceMotion} />
            </AreaChart>
          </ChartFrame>
        </ChartCard>
      </AnalyticsSection>

     
    </section>
  );
}
