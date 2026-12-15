const express = require("express");
const db = require("../config/db");
const authMiddleware = require("../middleware/authMiddleware");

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
            if (
                typeof deadline !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(deadline)
            ) {
                return { error: "Deadline must be a valid date in YYYY-MM-DD format" };
            }

            const parsedDeadline = new Date(`${deadline}T00:00:00.000Z`);
            if (
                Number.isNaN(parsedDeadline.getTime()) ||
                parsedDeadline.toISOString().slice(0, 10) !== deadline
            ) {
                return { error: "Deadline must be a valid date in YYYY-MM-DD format" };
            }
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

    if (partial && Object.keys(fields).length === 0) {
        return { error: "At least one task field must be provided" };
    }

    return { fields };
}

router.post("/", authMiddleware, (req, res) => {
    const validation = validateTaskFields(req.body);
    if (validation.error) {
        return res.status(400).json({ message: validation.error });
    }

    const { title, description, deadline, priority, completed } = validation.fields;
    const userId = req.user.id;
    const sql = `
        INSERT INTO tasks
        (user_id, title, description, deadline, priority, completed)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [userId, title, description, deadline, priority, completed],
        (err, result) => {
            if (err) {
                console.error("CREATE TASK ERROR:", err);
                return res.status(500).json({ message: "Failed to create task" });
            }

            return res.status(201).json({
                message: "Task created successfully",
                task: {
                    id: result.insertId,
                    user_id: userId,
                    title,
                    description,
                    deadline,
                    priority,
                    completed
                }
            });
        }
    );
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
        conditions.push("completed = ?");
        values.push(status === "completed" ? 1 : 0);
    }

    if (priority !== "all") {
        conditions.push("priority = ?");
        values.push(priority);
    }

    if (search) {
        conditions.push("title LIKE ?");
        values.push(`%${search}%`);
    }

    const sql = `
        SELECT id, user_id, title, description, deadline, priority, completed, created_at
        FROM tasks
        WHERE ${conditions.join(" AND ")}
        ORDER BY ${sortOrders[sort]}
    `;

    db.query(sql, values, (err, results) => {
        if (err) {
            console.error("GET TASKS ERROR:", err);
            return res.status(500).json({ message: "Failed to get tasks" });
        }

        return res.status(200).json(results);
    });
});

router.put("/:id", authMiddleware, (req, res) => {
    const taskId = parseTaskId(req.params.id);
    if (taskId === null) {
        return res.status(400).json({ message: "Invalid task ID" });
    }

    const validation = validateTaskFields(req.body, { partial: true });
    if (validation.error) {
        return res.status(400).json({ message: validation.error });
    }

    const columns = {
        title: "title",
        description: "description",
        deadline: "deadline",
        priority: "priority",
        completed: "completed"
    };
    const entries = Object.entries(validation.fields);
    const updates = entries.map(([field]) => `${columns[field]} = ?`);
    const values = entries.map(([field, value]) => value);
    values.push(taskId, req.user.id);

    const sql = `
        UPDATE tasks
        SET ${updates.join(", ")}
        WHERE id = ? AND user_id = ?
    `;

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error("UPDATE TASK ERROR:", err);
            return res.status(500).json({ message: "Failed to update task" });
        }

        if (result.affectedRows === 0) {
            return db.query(
                "SELECT id FROM tasks WHERE id = ? AND user_id = ?",
                [taskId, req.user.id],
                (lookupError, rows) => {
                    if (lookupError) {
                        console.error("VERIFY TASK UPDATE ERROR:", lookupError);
                        return res.status(500).json({ message: "Failed to update task" });
                    }

                    if (rows.length === 0) {
                        return res.status(404).json({ message: "Task not found" });
                    }

                    return res.status(200).json({ message: "Task updated successfully" });
                }
            );
        }

        return res.status(200).json({ message: "Task updated successfully" });
    });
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
