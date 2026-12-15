const express = require("express");
const db = require("../config/db");
const authMiddleware = require("../middleware/authMiddleware");
const { dateValid, nextDeadline, checklistOf, extraFields, planUpdate } = require("../taskFeatures");

const router = express.Router();
const priorities = new Set(["Low", "Medium", "High"]);
const sortOrders = {
    "deadline-asc": "deadline IS NULL ASC, deadline ASC, id DESC",
    "deadline-desc": "deadline IS NULL ASC, deadline DESC, id DESC",
    "created-asc": "created_at ASC, id ASC",
    "created-desc": "created_at DESC, id DESC",
    "id-desc": "id DESC"
};

function isObjectBody(body) {
    return body !== null && typeof body === "object" && !Array.isArray(body);
}

function parseTaskId(value) {
    if (!/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const taskId = Number(value);
    return Number.isSafeInteger(taskId) ? taskId : null;
}

function validateTaskFields(body, { partial = false } = {}) {
    if (!isObjectBody(body)) {
        return { error: "Task details must be provided as an object" };
    }

    const fields = {};
    const has = (field) => Object.prototype.hasOwnProperty.call(body, field);

    if (!partial || has("title")) {
        if (typeof body.title !== "string" || !body.title.trim()) {
            return { error: "Task title is required" };
        }

        fields.title = body.title.trim();
        if (fields.title.length > 255) {
            return { error: "Task title must be 255 characters or fewer" };
        }
    }

    if (!partial || has("description")) {
        if (body.description !== undefined && typeof body.description !== "string") {
            return { error: "Task description must be a string" };
        }

        fields.description = body.description || "";
        if (Buffer.byteLength(fields.description, "utf8") > 65535) {
            return { error: "Task description is too long" };
        }
    }

    if (!partial || has("deadline")) {
        const deadline = body.deadline === undefined ||
            body.deadline === null ||
            body.deadline === ""
            ? null
            : body.deadline;

        if (deadline !== null) {
            if (!dateValid(deadline)) return { error: "Deadline must be a valid date in YYYY-MM-DD format" };
        }

        fields.deadline = deadline;
    }

    if (!partial || has("priority")) {
        const priority = body.priority === undefined ? "Medium" : body.priority;
        if (typeof priority !== "string" || !priorities.has(priority)) {
            return { error: "Priority must be Low, Medium, or High" };
        }

        fields.priority = priority;
    }

    if (!partial || has("completed")) {
        const completed = body.completed;
        if (
            completed !== undefined &&
            typeof completed !== "boolean" &&
            completed !== 0 &&
            completed !== 1
        ) {
            return { error: "Completed must be a boolean value" };
        }

        fields.completed = completed === true || completed === 1 ? 1 : 0;
    }

    const extras = extraFields(body);
    if (extras.error) return extras;
    Object.assign(fields, extras.fields);
    if (partial && Object.keys(fields).length === 0) {
        return { error: "At least one task field must be provided" };
    }

    return { fields };
}

const taskColumns = "id, user_id, title, description, deadline, priority, completed, created_at, subject, in_progress, repeat_rule, repeat_generated, checklist, completed_at";
const publicTask = task => ({ ...task, checklist: checklistOf(task.checklist) });
const insertTask = async (c, userId, fields) => {
    const columns = Object.keys(fields);
    const [result] = await c.query(`INSERT INTO tasks (user_id, ${columns.join(", ")}) VALUES (${Array(columns.length + 1).fill("?").join(", ")})`, [userId, ...Object.values(fields)]);
    return result.insertId;
};
router.post("/", authMiddleware, async (req, res) => {
    const validation = validateTaskFields(req.body);
    if (validation.error) return res.status(400).json({ message: validation.error });
    const fields = { subject: '', in_progress: 0, repeat_rule: 'none', checklist: '[]', ...validation.fields };
    if (fields.repeat_rule !== 'none' && !nextDeadline(fields.deadline, fields.repeat_rule)) return res.status(400).json({ message: "Repeating tasks need a valid deadline with a next occurrence" });
    if (fields.completed && fields.repeat_rule !== 'none') return res.status(400).json({ message: "Create a repeating task before marking it completed" });
    if (fields.completed) { fields.completed_at = new Date(); fields.in_progress = 0; }
    try {
        const pool = db.promise();
        const id = await insertTask(pool, req.user.id, fields);
        const [[task]] = await pool.query(`SELECT ${taskColumns} FROM tasks WHERE id = ? AND user_id = ?`, [id, req.user.id]);
        return res.status(201).json({ message: "Task created successfully", task: publicTask(task) });
    } catch (err) {
        console.error("CREATE TASK ERROR:", err);
        return res.status(500).json({ message: "Failed to create task" });
    }
});

router.get("/", authMiddleware, (req, res) => {
    const status = req.query.status || "all";
    const priority = req.query.priority || "all";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const sort = req.query.sort || "id-desc";

    if (!["all", "pending", "completed"].includes(status)) {
        return res.status(400).json({ message: "Status must be all, pending, or completed" });
    }

    if (priority !== "all" && !priorities.has(priority)) {
        return res.status(400).json({ message: "Priority must be Low, Medium, or High" });
    }

    if (search.length > 100) {
        return res.status(400).json({ message: "Search must be 100 characters or fewer" });
    }

    if (!Object.prototype.hasOwnProperty.call(sortOrders, sort)) {
        return res.status(400).json({ message: "Invalid task sort order" });
    }

    const conditions = ["user_id = ?"];
    const values = [req.user.id];

    if (status !== "all") {
        conditions.push("COALESCE(completed, 0) = ?");
        values.push(status === "completed" ? 1 : 0);
    }

    if (priority !== "all") {
        conditions.push("priority = ?");
        values.push(priority);
    }

    if (search) {
        conditions.push("(title LIKE ? OR description LIKE ? OR subject LIKE ?)");
        values.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const sql = `
        SELECT ${taskColumns}
        FROM tasks
        WHERE ${conditions.join(" AND ")}
        ORDER BY ${sortOrders[sort]}
    `;

    db.query(sql, values, (err, results) => {
        if (err) {
            console.error("GET TASKS ERROR:", err);
            return res.status(500).json({ message: "Failed to get tasks" });
        }

        return res.status(200).json(results.map(publicTask));
    });
});

router.put("/:id", authMiddleware, async (req, res) => {
    const taskId = parseTaskId(req.params.id);
    if (taskId === null) return res.status(400).json({ message: "Invalid task ID" });
    const validation = validateTaskFields(req.body, { partial: true });
    if (validation.error) return res.status(400).json({ message: validation.error });
    let c;
    try {
        c = await db.promise().getConnection();
        await c.beginTransaction();
        const [[old]] = await c.query(`SELECT ${taskColumns} FROM tasks WHERE id = ? AND user_id = ? FOR UPDATE`, [taskId, req.user.id]);
        if (!old) { await c.rollback(); return res.status(404).json({ message: "Task not found" }); }
        const plan = planUpdate(old, validation.fields);
        if (plan.error) { await c.rollback(); return res.status(400).json({ message: plan.error }); }
        const entries = Object.entries(plan.patch);
        await c.query(`UPDATE tasks SET ${entries.map(([field]) => `${field} = ?`).join(", ")} WHERE id = ? AND user_id = ?`, [...entries.map(([,value]) => value), taskId, req.user.id]);
        let nextId = null;
        if (plan.occurrence) nextId = await insertTask(c, req.user.id, { ...plan.occurrence, completed: 0, in_progress: 0 });
        await c.commit();
        return res.status(200).json({ message: nextId ? "Task completed; next occurrence created" : "Task updated successfully", nextId });
    } catch (err) {
        if (c) await c.rollback().catch(() => {});
        console.error("UPDATE TASK ERROR:", err);
        return res.status(500).json({ message: "Failed to update task" });
    } finally { if (c) c.release(); }
});

router.delete("/:id", authMiddleware, (req, res) => {
    const taskId = parseTaskId(req.params.id);
    if (taskId === null) {
        return res.status(400).json({ message: "Invalid task ID" });
    }

    const sql = "DELETE FROM tasks WHERE id = ? AND user_id = ?";
    db.query(sql, [taskId, req.user.id], (err, result) => {
        if (err) {
            console.error("DELETE TASK ERROR:", err);
            return res.status(500).json({ message: "Failed to delete task" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Task not found" });
        }

        return res.status(200).json({ message: "Task deleted successfully" });
    });
});

module.exports = router;
