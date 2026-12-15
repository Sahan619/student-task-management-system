const test = require('node:test');
const assert = require('node:assert/strict');
const migrate = require('../config/migrate');
function fakePool(initial) {
    const columns = { tasks:new Set(initial), users:new Set(['id','name','email','password','created_at']) };
    const calls = [];
    const connection = { async query(sql) {
        calls.push(sql);
        if (sql.includes('GET_LOCK')) return [[{acquired:1}]];
        if (sql.startsWith('SHOW COLUMNS')) return [[...columns[sql.split(' ').at(-1)]].map(Field => ({Field}))];
        if (sql.startsWith('ALTER TABLE')) { const [, , table, , , name] = sql.split(' '); columns[table].add(name); }
        return [[]];
    }, release() { calls.push('RELEASE'); } };
    return { pool:{ async getConnection() { return connection; } }, calls, columns };
}
test('old schema migrates additively and repeat startup does not replay legacy values', async () => {
    const {pool,calls,columns} = fakePool(['id','user_id','title','description','due_date','status','created_at']);
    await migrate(pool);
    assert.ok(columns.tasks.has('deadline')); assert.ok(columns.tasks.has('checklist')); assert.ok(columns.users.has('theme'));
    assert.ok(calls.some(sql => sql.includes('deadline = due_date')));
    assert.ok(calls.some(sql => sql.includes("completed = 1 WHERE status = 'completed'")));
    assert.equal(calls.at(-1),'RELEASE'); calls.length = 0;
    await migrate(pool); assert.ok(!calls.some(sql => sql.startsWith('ALTER TABLE') || sql.startsWith('UPDATE tasks')));
});
test('already manually migrated database is not overwritten', async () => {
    const {pool,calls} = fakePool(['id','user_id','title','description','due_date','status','created_at','deadline','priority','completed']);
    await migrate(pool);
    assert.ok(!calls.some(sql => sql.includes('deadline = due_date') || sql.includes("completed = 1 WHERE status = 'completed'")));
});
