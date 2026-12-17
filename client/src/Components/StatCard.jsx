import { Card } from "./Card";

export function StatCard({ title, value, change, icon: Icon, color = "var(--color-accent)" }) {
  return (
    <Card className="flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider">{title}</p>
        <p className="text-2xl font-bold font-display mt-1">{value}</p>
        {change && (
          <p className="text-xs text-[var(--color-faint)] mt-1">{change}</p>
        )}
      </div>
      {Icon && (
        <div className="p-3 rounded-lg bg-[var(--color-surface-2)] text-[var(--color-accent)]">
          <Icon className="w-6 h-6" style={{ color }} />
        </div>
      )}
    </Card>
  );
}
