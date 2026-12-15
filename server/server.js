const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");

const app = express();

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

app.use("/api/auth", authRoutes);

app.use("/api/tasks", taskRoutes);


// ==========================================
// TEST
// ==========================================

app.get("/", (req, res) => {
    res.json({
        message: "Student Task Management API is running"
    });
});

app.use((err, req, res, next) => {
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

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});