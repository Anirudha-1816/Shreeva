const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function getDateKey(value) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] || '';
}

export function getTaskDeadline(dueDate, dueTime) {
  if (!dueDate) return null;
  const dateKey = getDateKey(dueDate);
  if (!dateKey) return null;

  const [year, month, day] = dateKey.split('-').map(Number);
  let hour = 23;
  let minute = 59;
  if (typeof dueTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d/.test(dueTime)) {
    [hour, minute] = dueTime.split(':').map(Number);
  }

  const deadline = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(deadline.getTime()) ? null : deadline;
}

function formatDuration(milliseconds) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / MS_PER_MINUTE));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours ? `${days} day${days === 1 ? '' : 's'} ${hours} hr left` : `${days} day${days === 1 ? '' : 's'} left`;
  }
  if (hours > 0) {
    return minutes ? `${hours} hr ${minutes} min left` : `${hours} hr left`;
  }
  return `${minutes} min left`;
}

function formatDeadlineSubtitle(deadline, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const deadlineDay = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());
  const dayDifference = Math.round((deadlineDay - today) / MS_PER_DAY);
  const time = deadline.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  if (dayDifference === 0) return `Due today at ${time}`;
  if (dayDifference === 1) return `Due tomorrow at ${time}`;
  if (dayDifference === -1) return `Due yesterday at ${time}`;
  return `Due ${deadline.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} at ${time}`;
}

function calculateProgress(createdAt, deadline, now) {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return null;
  const duration = deadline.getTime() - created.getTime();
  if (duration <= 0) return 100;
  const elapsed = now.getTime() - created.getTime();
  return Math.max(0, Math.min(100, (elapsed / duration) * 100));
}

function getRemainingTone(remainingPercent) {
  if (remainingPercent === null) return 'neutral';
  if (remainingPercent <= 30) return 'danger';
  if (remainingPercent < 50) return 'warning';
  return 'success';
}

export function calculateTaskTimeLeft(task, now = new Date()) {
  if (task?.status === 'done') {
    return { state: 'completed', tone: 'neutral', label: 'Completed', subtitle: 'Task completed', progress: 100 };
  }

  const deadline = getTaskDeadline(task?.dueDate, task?.dueTime);
  if (!deadline) {
    return { state: 'none', tone: 'neutral', label: 'No due date', subtitle: 'No due date', progress: 0 };
  }

  const difference = deadline.getTime() - now.getTime();
  if (difference < 0) {
    const overdueBy = Math.abs(difference);
    const days = Math.floor(overdueBy / MS_PER_DAY);
    const hours = Math.floor((overdueBy % MS_PER_DAY) / MS_PER_HOUR);
    const minutes = Math.floor((overdueBy % MS_PER_HOUR) / MS_PER_MINUTE);
    let overdueLabel;
    if (days > 0) overdueLabel = `Overdue by ${days} day${days === 1 ? '' : 's'}`;
    else if (hours > 0) overdueLabel = `Overdue by ${hours} hr${minutes ? ` ${minutes} min` : ''}`;
    else overdueLabel = `Overdue by ${minutes} min`;

    return {
      state: 'overdue',
      tone: 'danger',
      label: overdueLabel,
      subtitle: formatDeadlineSubtitle(deadline, now),
      progress: 100,
      remainingPercent: 0,
    };
  }

  const progress = calculateProgress(task?.createdAt, deadline, now);
  const remainingPercent = progress === null ? null : Math.max(0, 100 - progress);

  return {
    state: 'active',
    tone: getRemainingTone(remainingPercent),
    label: formatDuration(difference),
    subtitle: formatDeadlineSubtitle(deadline, now),
    progress,
    remainingPercent,
  };
}
