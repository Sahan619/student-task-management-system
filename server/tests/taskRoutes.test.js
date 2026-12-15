const assert = require("node:assert/strict");
const Module = require("node:module");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const database = {
    tasks: [],
    nextId: 1,
    execute(sql, values) {
        const normalizedSql = sql.replace(/\s+/g, " ").trim();
        if (normalizedSql.startsWith("INSERT INTO tasks")) {
            const columns = normalizedSql.match(/INSERT INTO tasks \((.*?)\)/)[1].split(", ");
            const task = { id: this.nextId++, created_at: new Date().toISOString(), completed_at: null, repeat_generated: 0, ...Object.fromEntries(columns.map((column, i) => [column, values[i]])) };
            this.tasks.push(task);
            return { insertId: task.id };
        }
        if (normalizedSql.startsWith("SELECT")) {
            if (normalizedSql.includes("WHERE id = ? AND user_id = ?")) return this.tasks.filter(task => task.id === values[0] && task.user_id === values[1]).map(task => ({ ...task }));
            let index = 1;
            let results = this.tasks.filter(task => task.user_id === values[0]);
            if (normalizedSql.includes("COALESCE(completed, 0) = ?")) results = results.filter(task => task.completed === values[index]);
            if (normalizedSql.includes("COALESCE(completed, 0) = ?")) index++;
            if (normalizedSql.includes("priority = ?")) { const priority = values[index++]; results = results.filter(task => task.priority === priority); }
            if (normalizedSql.includes("title LIKE ?")) { const search = values[index++].slice(1,-1).toLowerCase(); results = results.filter(task => [task.title, task.description, task.subject].some(value => String(value).toLowerCase().includes(search))); }
            return results.map(task => ({ ...task }));
        }
        if (normalizedSql.startsWith("UPDATE tasks")) {
            const assignments = normalizedSql.match(/SET (.*?) WHERE/)[1].split(", ").map(assignment => assignment.split(" = ")[0]);
            const task = this.tasks.find(item => item.id === values[assignments.length] && item.user_id === values[assignments.length + 1]);
            if (!task) return { affectedRows: 0 };
            assignments.forEach((field,i) => { task[field] = values[i]; });
            return { affectedRows: 1 };
        }
        if (normalizedSql.startsWith("DELETE FROM tasks")) {
            const index = this.tasks.findIndex(task => task.id === values[0] && task.user_id === values[1]);
            if (index < 0) return { affectedRows: 0 };
            this.tasks.splice(index,1); return { affectedRows: 1 };
        }
        throw new Error("Unexpected SQL: " + normalizedSql);
    },
    query(sql, values, callback) {
        try { callback(null,this.execute(sql,values)); } catch (err) { callback(err); }
    },
    promise() {
        const db = this;
        const query = async (sql,values) => [db.execute(sql,values)];
        return { query, async getConnection() {
            let snapshot;
            return { query, async beginTransaction() { snapshot = structuredClone(db.tasks); }, async commit() { snapshot = null; }, async rollback() { if (snapshot) db.tasks = snapshot; }, release() {} };
        } };
    }
};

const databasePath = require.resolve("../config/db");
const databaseModule = new Module(databasePath);
databaseModule.filename = databasePath;
databaseModule.loaded = true;
databaseModule.exports = database;
require.cache[databasePath] = databaseModule;

const taskRoutes = require("../routes/taskRoutes");
const jwtSecret = "task-routes-test-secret";
const app = express();
app.use(express.json());
app.use("/api/tasks", taskRoutes);

function tokenFor(id) {
    return jwt.sign({ id }, jwtSecret);
}

test("task validation, filtering, updates, and user authorization", async (t) => {
    const previousJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = jwtSecret;
    database.tasks.length = 0;
    database.nextId = 1;

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/tasks`;

    async function request(path = "", { userId = 7, method = "GET", body } = {}) {
        const headers = { Authorization: `Bearer ${tokenFor(userId)}` };
        if (body !== undefined) headers["Content-Type"] = "application/json";
        return fetch(`${baseUrl}${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    }

    try {
        await t.test("rejects missing credentials, malformed IDs, and invalid task values", async () => {
            const noToken = await fetch(baseUrl);
            assert.equal(noToken.status, 401);
            assert.equal((await request("", { method: "POST", body: {} })).status, 400);
            assert.equal((await request("", {
                method: "POST",
                body: { title: "Bad date", deadline: "2026-02-30" }
            })).status, 400);
            assert.equal((await request("", {
                method: "POST",
                body: { title: "Bad priority", priority: "Urgent" }
            })).status, 400);
            assert.equal((await request("/not-an-id", {
                method: "PUT",
                body: { completed: true }
            })).status, 400);
        });

        await t.test("creates user-scoped tasks and filters/sorts without changing the array response", async () => {
            const first = await request("", {
                method: "POST",
                body: {
                    title: "Exam preparation",
                    description: "Review notes",
                    deadline: "2026-12-01",
                    priority: "High"
                }
            });
            const firstData = await first.json();
            assert.equal(first.status, 201);
            assert.equal(firstData.task.user_id, 7);
            assert.equal(firstData.task.completed, 0);

            const second = await request("", {
                method: "POST",
                body: { title: "Study plan", priority: "Low" }
            });
            assert.equal(second.status, 201);

            const anotherUsersTask = await request("", {
                userId: 8,
                method: "POST",
                body: { title: "Private task" }
            });
            assert.equal(anotherUsersTask.status, 201);

            const filtered = await request(
                "?status=pending&priority=High&search=exam&sort=deadline-asc"
            );
            const tasks = await filtered.json();
            assert.equal(filtered.status, 200);
            assert.ok(Array.isArray(tasks));
            assert.equal(tasks.length, 1);
            assert.equal(tasks[0].title, "Exam preparation");

            assert.equal((await request("?status=invalid")).status, 400);
            assert.equal((await request("?sort=title-desc")).status, 400);
        });

        await t.test("updates details and completion, and prevents cross-user access", async () => {
            const detailUpdate = await request("/1", {
                method: "PUT",
                body: { title: "Exam review" }
            });
            assert.equal(detailUpdate.status, 200);
            assert.equal(database.tasks[0].title, "Exam review");

            const noOpUpdate = await request("/1", {
                method: "PUT",
                body: { title: "Exam review" }
            });
            assert.equal(noOpUpdate.status, 200);

            assert.equal((await request("/1", {
                method: "PUT",
                body: { completed: true }
            })).status, 200);
            assert.equal(database.tasks[0].completed, 1);

            assert.equal((await request("/1", {
                userId: 8,
                method: "PUT",
                body: { completed: false }
            })).status, 404);
            assert.equal((await request("/1", {
                userId: 8,
                method: "DELETE"
            })).status, 404);
            assert.equal((await request("/1", { method: "DELETE" })).status, 200);
            assert.equal(database.tasks.some((task) => task.id === 1), false);
        });
        await t.test("recurring tasks, checklist persistence, and transactional completion", async () => {
            const created = await request("", { method: "POST", body: { title: "Weekly review", subject: "DevOps", deadline: "2026-12-31", repeat_rule: "weekly", in_progress: true, checklist: [{ text: "Read", done: true }] } });
            assert.equal(created.status, 201);
            const task = (await created.json()).task;
            assert.equal(task.subject, "DevOps");
            assert.equal(task.in_progress, 1);
            assert.deepEqual(task.checklist, [{ text: "Read", done: true }]);
            assert.equal((await request(`/${task.id}`, { userId: 8, method: "PUT", body: { completed: true } })).status, 404);
            const completed = await request(`/${task.id}`, { method: "PUT", body: { completed: true } });
            assert.equal(completed.status, 200);
            const { nextId } = await completed.json();
            assert.ok(nextId);
            const list = await (await request()).json();
            const next = list.find(item => item.id === nextId);
            assert.equal(next.deadline, "2027-01-07");
            assert.equal(next.completed, 0);
            assert.deepEqual(next.checklist, [{ text: "Read", done: false }]);
            assert.equal(list.find(item => item.id === task.id).in_progress, 0);
            const duplicate = await request(`/${task.id}`, { method: "PUT", body: { completed: true } });
            assert.equal((await duplicate.json()).nextId, null);
            await request(`/${task.id}`, { method: "PUT", body: { completed: false } });
            const recompleted = await request(`/${task.id}`, { method: "PUT", body: { completed: true } });
            assert.equal((await recompleted.json()).nextId, null);
        });
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });

        if (previousJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = previousJwtSecret;
        }
    }
});
