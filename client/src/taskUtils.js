// Dates are calendar days, not instants. Avoid UTC conversion of local dates.
export const isTaskCompleted = (task) => task.completed === true || task.completed === 1;
export const dateValue = (value) => value ? String(value).slice(0, 10) : '';
export function todayValue(now = new Date()) {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function deadlineStatus(task, now = new Date()) {
    const date = dateValue(task.deadline);
    if (isTaskCompleted(task)) return 'completed';
    if (!date) return 'unscheduled';
    const today = todayValue(now);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    if (date < today) return 'overdue';
    if (date === today) return 'today';
    return date <= todayValue(end) ? 'upcoming' : 'later';
}
export function summarizeTasks(tasks, now = new Date()) {
    const pending = tasks.filter(task => !isTaskCompleted(task));
    const completed = tasks.length - pending.length;
    const overdue = pending.filter(task => deadlineStatus(task, now) === 'overdue');
    const upcoming = pending.filter(task => ['today', 'upcoming'].includes(deadlineStatus(task, now)))
        .sort((a, b) => dateValue(a.deadline).localeCompare(dateValue(b.deadline)));
    return { total: tasks.length, pending: pending.length, completed, overdue, upcoming,
        percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0,
        high: pending.filter(task => task.priority === 'High').length };
}
