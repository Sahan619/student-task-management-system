const rules = new Set(['none', 'daily', 'weekly', 'monthly']);
function dateValid(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1000-01-01' || value > '9999-12-31') return false;
    const d = new Date(value + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
}
function nextDeadline(value, rule) {
    if (!dateValid(value) || !rules.has(rule) || rule === 'none') return null;
    const d = new Date(value + 'T00:00:00Z');
    if (rule === 'monthly') {
        const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
        const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
        d.setUTCDate(Math.min(day, end));
    } else d.setUTCDate(d.getUTCDate() + (rule === 'daily' ? 1 : 7));
    const result = d.toISOString().slice(0,10);
    return dateValid(result) ? result : null;
}
function checklistOf(value) {
    if (typeof value === 'string') { try { value = JSON.parse(value); } catch { return []; } }
    return Array.isArray(value) ? value : [];
}
function extraFields(body) {
    const fields = {};
    if ('subject' in body) {
        if (typeof body.subject !== 'string' || body.subject.trim().length > 100) return { error: 'Subject must be at most 100 characters' };
        fields.subject = body.subject.trim();
    }
    if ('in_progress' in body) {
        if (![true, false, 0, 1].includes(body.in_progress)) return { error: 'Invalid task stage' };
        fields.in_progress = Number(Boolean(body.in_progress));
    }
    if ('repeat_rule' in body) {
        if (!rules.has(body.repeat_rule)) return { error: 'Invalid repeat frequency' };
        fields.repeat_rule = body.repeat_rule;
    }
    if ('checklist' in body) {
        if (!Array.isArray(body.checklist) || body.checklist.length > 30 || body.checklist.some(item => !item || typeof item.text !== 'string' || !item.text.trim() || item.text.trim().length > 150 || typeof item.done !== 'boolean')) return { error: 'Checklist accepts up to 30 items, 150 characters each' };
        fields.checklist = JSON.stringify(body.checklist.map(item => ({ text: item.text.trim(), done: item.done })));
        if (Buffer.byteLength(fields.checklist) > 10000) return { error: 'Checklist is too long' };
    }
    return { fields };
}
function planUpdate(old, patch, now = new Date()) {
    const next = { ...old, ...patch };
    if (next.repeat_rule !== 'none' && (!nextDeadline(next.deadline, next.repeat_rule))) return { error: 'Repeating tasks need a valid deadline with a next occurrence' };
    if (Number(next.completed)) patch.in_progress = 0;
    const newlyCompleted = Number(next.completed) && !Number(old.completed);
    if (newlyCompleted) patch.completed_at = now;
    if (!Number(next.completed) && Number(old.completed)) patch.completed_at = null;
    let occurrence = null;
    if (newlyCompleted && next.repeat_rule !== 'none' && !Number(old.repeat_generated)) {
        patch.repeat_generated = 1;
        occurrence = { title: next.title, description: next.description, deadline: nextDeadline(next.deadline, next.repeat_rule), priority: next.priority, subject: next.subject, repeat_rule: next.repeat_rule, checklist: JSON.stringify(checklistOf(next.checklist).map(item => ({ ...item, done: false }))) };
    }
    return { patch, occurrence };
}
module.exports = { dateValid, nextDeadline, checklistOf, extraFields, planUpdate };
