const test = require('node:test');
const assert = require('node:assert/strict');
const { dateValid,nextDeadline,extraFields,planUpdate } = require('../taskFeatures');
test('validates dates and recurrence at month and year boundaries', () => {
    assert.equal(dateValid('2026-02-30'),false); assert.equal(dateValid('0001-01-01'),false);
    assert.equal(nextDeadline('2028-01-31','monthly'),'2028-02-29'); assert.equal(nextDeadline('2026-12-31','weekly'),'2027-01-07'); assert.equal(nextDeadline('9999-12-31','daily'),null);
});
test('extra fields enforce limits and checklist item shape', () => {
    assert.ok(extraFields({ subject:'x'.repeat(101) }).error); assert.ok(extraFields({ repeat_rule:'yearly' }).error); assert.ok(extraFields({ checklist:[{text:'',done:false}] }).error);
    assert.deepEqual(extraFields({subject:' CS ',in_progress:true,checklist:[{text:' Read ',done:false}]}).fields,{subject:'CS',in_progress:1,checklist:'[{"text":"Read","done":false}]'});
});
test('completion creates one next occurrence and resets its checklist', () => {
    const old = { title:'Review',description:'',subject:'CS',deadline:'2026-12-15',priority:'High',completed:0,repeat_rule:'weekly',repeat_generated:0,in_progress:1,checklist:[{text:'Read',done:true}] };
    const now = new Date('2026-12-15T12:00:00Z'); const result = planUpdate(old,{completed:1},now);
    assert.equal(result.patch.in_progress,0); assert.equal(result.patch.completed_at,now); assert.equal(result.patch.repeat_generated,1); assert.equal(result.occurrence.deadline,'2026-12-22'); assert.equal(result.occurrence.checklist,'[{"text":"Read","done":false}]');
    assert.equal(planUpdate({...old,repeat_generated:1},{completed:1}).occurrence,null); assert.equal(planUpdate({...old,completed:1},{completed:0}).patch.completed_at,null);
    assert.ok(planUpdate(old,{deadline:null}).error);
});
