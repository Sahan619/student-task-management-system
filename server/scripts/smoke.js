// Integration smoke test for an isolated, EMPTY CI database only.
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
async function main() {
    if (process.env.DB_NAME !== 'student_task_ci') throw new Error('Smoke test requires isolated student_task_ci database');
    const connection = await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT || 3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
    let child;
    try {
        const [existing] = await connection.query('SHOW TABLES');
        if (existing.length) throw new Error('Smoke test requires an empty database; will not overwrite tables');
        await connection.query('CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(255) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
        await connection.query("CREATE TABLE tasks (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, title VARCHAR(255) NOT NULL, description TEXT, due_date DATE, status ENUM('pending','in_progress','completed') DEFAULT 'pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
        const password = 'Smoke-only-password';
        const [user] = await connection.query('INSERT INTO users (name,email,password) VALUES (?,?,?)',['Legacy Student','legacy@example.test',await bcrypt.hash(password,10)]);
        await connection.query("INSERT INTO tasks (user_id,title,due_date,status) VALUES (?, 'Legacy assignment', '2026-12-20', 'completed')",[user.insertId]);
        child = spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,ADMIN_USER_IDS:String(user.insertId)},stdio:'inherit'});
        const url = `http://127.0.0.1:${process.env.PORT || 5050}/api`;
        let ready = false;
        for (let i=0;i<60;i++) {
            if (child.exitCode !== null) throw new Error('Server exited during migration');
            try { if ((await fetch(url+'/ready')).ok) { ready=true; break; } } catch { /* Wait for startup. */ }
            await delay(500);
        }
        assert.ok(ready,'API ready after migration');
        const api = async (route, {token,method='GET',body,status=200}={}) => {
            const response = await fetch(url+route,{method,headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
            const data = await response.json();
            assert.equal(response.status,status,`${method} ${route}: ${JSON.stringify(data)}`);
            return data;
        };
        const {token} = await api('/auth/login',{method:'POST',body:{email:'legacy@example.test',password}});
        const [legacy] = await api('/tasks',{token});
        assert.equal(legacy.deadline,'2026-12-20'); assert.equal(legacy.completed,1);
        const profile = await api('/workspace/profile',{token}); assert.equal(profile.isAdmin,true);
        const changed = await api('/workspace/profile',{token,method:'PUT',body:{name:'Legacy Student',theme:'dark',reminder_days:3,notifications_enabled:true,focus_minutes:25,break_minutes:5}}); assert.equal(changed.theme,'dark');
        const {task} = await api('/tasks',{token,method:'POST',status:201,body:{title:'Weekly assignment',subject:'DevOps',deadline:'2026-12-31',repeat_rule:'weekly',in_progress:true,checklist:[{text:'Review notes',done:true}]}});
        assert.equal(task.in_progress,1); assert.equal(task.checklist[0].done,true);
        const {nextId} = await api(`/tasks/${task.id}`,{token,method:'PUT',body:{completed:true}}); assert.ok(nextId);
        const repeat = await api(`/tasks/${task.id}`,{token,method:'PUT',body:{completed:true}}); assert.equal(repeat.nextId,null);
        const next = (await api('/tasks',{token})).find(t=>t.id===nextId); assert.equal(next.deadline,'2027-01-07'); assert.equal(next.checklist[0].done,false);
        const focus = {session_id:'ci-smoke-session-001',duration_minutes:25};
        await api('/workspace/focus',{token,method:'POST',body:focus}); await api('/workspace/focus',{token,method:'POST',body:focus});
        assert.equal((await api('/workspace/focus',{token})).length,1);
        assert.equal(Number((await api('/workspace/admin',{token})).tasks),3);
        await api('/auth/register',{method:'POST',status:201,body:{name:'Another Student',email:'other@example.test',password}});
        const other = (await api('/auth/login',{method:'POST',body:{email:'other@example.test',password}})).token;
        assert.equal((await api('/tasks',{token:other})).length,0);
        await api(`/tasks/${task.id}`,{token:other,method:'PUT',body:{completed:false},status:404});
        await api('/workspace/admin',{token:other,status:403});
        await api('/tasks',{status:401});
        console.log('Live migration, recurrence, account isolation, preferences, focus and admin smoke checks passed.');
    } finally {
        if (child && child.exitCode === null) child.kill('SIGTERM');
        await connection.end();
    }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
