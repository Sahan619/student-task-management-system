import test from 'node:test';
import assert from 'node:assert/strict';
import { stageOf, stagePatch, monthDays, remindersFor, weekReport, taskCSV } from '../src/plannerUtils.js';
test('stages and patches stay consistent with completed flag', () => {
    assert.equal(stageOf({ completed:1,in_progress:1 }), 'done');
    assert.equal(stageOf({ completed:0,in_progress:1 }), 'progress');
    assert.deepEqual(stagePatch('todo'), { completed:false,in_progress:false });
});
test('calendar has Monday-first alignment and leap day', () => {
    const days = monthDays(2028,1);
    assert.equal(days[0],null);
    assert.equal(days[1],'2028-02-01');
    assert.equal(days.at(-1),'2028-02-29');
});
test('reminders exclude completed tasks and honor the selected threshold', () => {
    const tasks = [{deadline:'2026-12-14',completed:0},{deadline:'2026-12-15',completed:0},{deadline:'2026-12-18',completed:0},{deadline:'2026-12-19',completed:0},{deadline:'2026-12-15',completed:1}];
    assert.deepEqual(remindersFor(tasks,new Date(2026,11,15),3).map(x => x.label),['Overdue','Today','Upcoming']);
});
test('reports do not invent completion timestamps and sum focus minutes', () => {
    const tasks = [{created_at:'2026-12-15T12:00:00',completed:1,completed_at:'2026-12-15T12:30:00'},{completed:1,created_at:'2026-12-15T09:00:00'}];
    const sessions = [{created_at:'2026-12-15T12:30:00',duration_minutes:25},{created_at:'2026-12-15T14:00:00',duration_minutes:15}];
    assert.deepEqual(weekReport(tasks,sessions,new Date(2026,11,15)).at(-1),{ day:'2026-12-15',created:2,completed:1,minutes:40 });
});
test('CSV escapes quotes and prevents spreadsheet formulas', () => {
    const csv = taskCSV([{ title:'=SUM(1,2)',description:'He said "hi"',checklist:[{text:'A',done:true}],completed:1 }]);
    assert.ok(csv.includes('"\'=SUM(1,2)"')); assert.ok(csv.includes('"He said ""hi"""')); assert.ok(csv.includes('[x] A'));
});
