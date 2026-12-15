require("dotenv").config();
const express = require("express");
const db = require("./config/db");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const migrate = require("./config/migrate");

const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    next();
});

// ==========================================
// MIDDLEWARE
// ==========================================

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: allowedOrigins
    })
);

app.use(express.json({ limit: "16kb" }));

// ==========================================
// ROUTES
// ==========================================

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/ready", (req, res) => {
    db.query({ sql: "SELECT 1", timeout: 3000 }, (err) => {
        res.status(err ? 503 : 200).json({ status: err ? "unavailable" : "ready" });
    });
});

app.use("/api/auth", authRoutes);

app.use("/api/tasks", taskRoutes);
app.use("/api/workspace", workspaceRoutes);


// ==========================================
// TEST
// ==========================================

app.get("/", (req, res) => {
    res.json({
        message: "Student Task Management API is running"
    });
});

app.use((req, res) => res.status(404).json({ message: "Endpoint not found" }));

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Invalid JSON request body" });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "Request body is too large" });
    }

    console.error("REQUEST ERROR:", err);
    return res.status(500).json({ message: "Internal server error" });
});

// ==========================================
// SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET must be configured before starting the API");
    process.exit(1);
}
async function start() {
    await migrate(db.promise());
    const server = app.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
    function shutdown() {
        server.close(() => db.end(() => process.exit(0)));
        setTimeout(() => process.exit(1), 10000).unref();
    }
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
}
start().catch(err => {
    console.error("Startup migration failed. Check DB connection and CREATE/ALTER permissions:", err.message);
    db.end(() => process.exit(1));
});
