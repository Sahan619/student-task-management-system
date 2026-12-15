import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineStatus, summarizeTasks, dateValue, todayValue } from '../src/taskUtils.js';
const now = new Date(2026, 11, 15, 14);
const task = (deadline, completed = 0, priority = 'Medium') => ({ deadline, completed, priority });
test('classifies calendar dates correctly including the seven-day boundary', () => {
    assert.equal(todayValue(now), '2026-12-15');
    assert.equal(dateValue('2026-12-15T00:00:00.000Z'), '2026-12-15');
    assert.equal(deadlineStatus(task('2026-12-14'), now), 'overdue');
    assert.equal(deadlineStatus(task('2026-12-15'), now), 'today');
    assert.equal(deadlineStatus(task('2026-12-22'), now), 'upcoming');
    assert.equal(deadlineStatus(task('2026-12-23'), now), 'later');
    assert.equal(deadlineStatus(task(null), now), 'unscheduled');
    assert.equal(deadlineStatus(task('2026-12-14', true), now), 'completed');
});
test('summarizes real tasks and excludes completed tasks from urgent counts', () => {
    const tasks = [task('2026-12-14', 0, 'High'), task('2026-12-14', 1, 'High'), task('2026-12-18'), task('2026-12-15')];
    const result = summarizeTasks(tasks, now);
    assert.equal(result.total, 4);
    assert.equal(result.completed, 1);
    assert.equal(result.pending, 3);
    assert.equal(result.percent, 25);
    assert.equal(result.high, 1);
    assert.equal(result.overdue.length, 1);
    assert.deepEqual(result.upcoming.map(t => t.deadline), ['2026-12-15','2026-12-18']);
});
test('empty workspace has zero progress and no upcoming tasks', () => {
    const result = summarizeTasks([], now);
    assert.equal(result.percent, 0);
    assert.equal(result.total, 0);
    assert.deepEqual(result.upcoming, []);
});
test('week boundary rolls into the next year', () => {
    assert.equal(deadlineStatus(task('2027-01-04'), new Date(2026, 11, 28)), 'upcoming');
    assert.equal(deadlineStatus(task('2027-01-05'), new Date(2026, 11, 28)), 'later');
});
