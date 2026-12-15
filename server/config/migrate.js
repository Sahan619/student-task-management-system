// Additive, repeatable migration for old local databases and Docker volumes.
async function migrate(pool) {
    const c = await pool.getConnection();
    let locked = false;
    try {
        const [[lock]] = await c.query("SELECT GET_LOCK(CONCAT('stm_', LEFT(SHA2(DATABASE(), 256), 48)), 30) AS acquired");
        if (lock.acquired !== 1) throw new Error('Could not acquire schema migration lock');
        locked = true;
        await c.query(`CREATE TABLE IF NOT EXISTS users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(255) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
        await c.query(`CREATE TABLE IF NOT EXISTS tasks (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, title VARCHAR(255) NOT NULL, description TEXT, deadline DATE NULL, priority VARCHAR(20) DEFAULT 'Medium', completed BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
        const add = async (table, fields) => {
            const [rows] = await c.query(`SHOW COLUMNS FROM ${table}`);
            const before = new Set(rows.map(row => row.Field));
            for (const [name, definition] of Object.entries(fields)) {
                if (!before.has(name)) await c.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
            }
            return before;
        };
        const old = await add('tasks', {
            deadline: 'DATE NULL', priority: "VARCHAR(20) DEFAULT 'Medium'", completed: 'BOOLEAN DEFAULT FALSE',
            subject: "VARCHAR(100) NOT NULL DEFAULT ''", in_progress: 'BOOLEAN NOT NULL DEFAULT FALSE',
            repeat_rule: "VARCHAR(10) NOT NULL DEFAULT 'none'", repeat_generated: 'BOOLEAN NOT NULL DEFAULT FALSE',
            checklist: 'JSON NULL', completed_at: 'TIMESTAMP NULL DEFAULT NULL',
        });
        // Backfill only newly introduced columns; never overwrite newer edits on restart.
        if (!old.has('deadline') && old.has('due_date')) await c.query('UPDATE tasks SET deadline = due_date WHERE deadline IS NULL');
        if (!old.has('completed') && old.has('status')) await c.query("UPDATE tasks SET completed = 1 WHERE status = 'completed'");
        if (!old.has('in_progress') && old.has('status')) await c.query("UPDATE tasks SET in_progress = 1 WHERE status = 'in_progress' AND COALESCE(completed, 0) = 0");
        await add('users', { theme: "VARCHAR(10) NOT NULL DEFAULT 'light'", reminder_days: 'INT NOT NULL DEFAULT 7', notifications_enabled: 'BOOLEAN NOT NULL DEFAULT TRUE', focus_minutes: 'INT NOT NULL DEFAULT 25', break_minutes: 'INT NOT NULL DEFAULT 5' });
        await c.query(`CREATE TABLE IF NOT EXISTS focus_sessions (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, session_id VARCHAR(64) NOT NULL, duration_minutes INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY focus_session_user (user_id, session_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
    } finally {
        try { if (locked) await c.query("SELECT RELEASE_LOCK(CONCAT('stm_', LEFT(SHA2(DATABASE(), 256), 48)))"); }
        finally { c.release(); }
    }
}
module.exports = migrate;
