import { dateValue, todayValue, isTaskCompleted } from './taskUtils.js';
export const stages = ['todo', 'progress', 'done'];
export const stageLabel = { todo: 'To do', progress: 'In progress', done: 'Completed' };
export const stageOf = task => isTaskCompleted(task) ? 'done' : Number(task.in_progress) ? 'progress' : 'todo';
export const stagePatch = stage => ({ completed: stage === 'done', in_progress: stage === 'progress' });
export function monthDays(year, month) {
    const start = new Date(year, month, 1);
    const blanks = Array.from({ length: (start.getDay() + 6) % 7 }, () => null);
    return [...blanks, ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => todayValue(new Date(year, month, i + 1)))];
}
export function remindersFor(tasks, now, days) {
    const today = todayValue(now), end = todayValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
    return tasks.filter(t => !isTaskCompleted(t) && dateValue(t.deadline) && dateValue(t.deadline) <= end)
        .sort((a,b) => dateValue(a.deadline).localeCompare(dateValue(b.deadline)))
        .map(task => ({ task, label: dateValue(task.deadline) < today ? 'Overdue' : dateValue(task.deadline) === today ? 'Today' : 'Upcoming' }));
}
const timestampDay = value => {
    if (!value) return '';
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? todayValue(d) : '';
};
export function weekReport(tasks, sessions, now) {
    return Array.from({ length: 7 }, (_, i) => {
        const day = todayValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 6));
        return { day, created: tasks.filter(t => timestampDay(t.created_at) === day).length,
            completed: tasks.filter(t => isTaskCompleted(t) && timestampDay(t.completed_at) === day).length,
            minutes: sessions.filter(s => timestampDay(s.created_at) === day).reduce((sum,s) => sum + Number(s.duration_minutes || 0), 0) };
    });
}
export function taskCSV(tasks) {
    const cell = value => {
        let s = String(value ?? '');
        // Prevent formula injection when opening the CSV in a spreadsheet.
        if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s)) s = "'" + s;
        return '"' + s.replaceAll('"', '""') + '"';
    };
    return [['Title','Description','Subject','Deadline','Priority','Status','Repeat','Checklist'], ...tasks.map(t => [t.title,t.description,t.subject,dateValue(t.deadline),t.priority,stageLabel[stageOf(t)],t.repeat_rule,(t.checklist || []).map(item => (item.done ? '[x] ' : '[ ] ') + item.text).join('; ')])].map(row => row.map(cell).join(',')).join('\r\n');
}
