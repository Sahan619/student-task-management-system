const assert = require("node:assert/strict");
const Module = require("node:module");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const database = {
    tasks: [],
    query(sql, values, callback) {
        const normalizedSql = sql.replace(/\s+/g, " ").trim();

        if (normalizedSql.startsWith("INSERT INTO tasks")) {
            const [user_id, title, description, deadline, priority, completed] = values;
            const task = {
                id: this.tasks.length + 1,
                user_id,
                title,
                description,
                deadline,
                priority,
                completed,
                created_at: new Date().toISOString()
            };
            this.tasks.push(task);
            callback(null, { insertId: task.id });
            return;
        }

        if (normalizedSql.startsWith("SELECT id FROM tasks")) {
            const [id, userId] = values;
            callback(null, this.tasks.filter((task) =>
                task.id === id && task.user_id === userId
            ));
            return;
        }

        if (normalizedSql.startsWith("SELECT")) {
            const userId = values[0];
            let index = 1;
            let results = this.tasks.filter((task) => task.user_id === userId);

            if (normalizedSql.includes("completed = ?")) {
                const completed = values[index++];
                results = results.filter((task) => task.completed === completed);
            }
            if (normalizedSql.includes("priority = ?")) {
                const priority = values[index++];
                results = results.filter((task) => task.priority === priority);
            }
            if (normalizedSql.includes("title LIKE ?")) {
                const search = values[index++].slice(1, -1).toLowerCase();
                results = results.filter((task) => task.title.toLowerCase().includes(search));
            }
            callback(null, results);
            return;
        }

        if (normalizedSql.startsWith("UPDATE tasks")) {
            const assignments = normalizedSql.match(/SET (.*?) WHERE/)[1]
                .split(", ")
                .map((assignment) => assignment.split(" = ")[0]);
            const id = values[assignments.length];
            const userId = values[assignments.length + 1];
            const task = this.tasks.find((item) =>
                item.id === id && item.user_id === userId
            );

            if (!task) {
                callback(null, { affectedRows: 0 });
                return;
            }

            let changed = false;
            assignments.forEach((field, assignmentIndex) => {
                if (task[field] !== values[assignmentIndex]) changed = true;
                task[field] = values[assignmentIndex];
            });
            callback(null, { affectedRows: changed ? 1 : 0 });
            return;
        }

        if (normalizedSql.startsWith("DELETE FROM tasks")) {
            const [id, userId] = values;
            const index = this.tasks.findIndex((task) =>
                task.id === id && task.user_id === userId
            );
            if (index === -1) {
                callback(null, { affectedRows: 0 });
                return;
            }

            this.tasks.splice(index, 1);
            callback(null, { affectedRows: 1 });
        }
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
