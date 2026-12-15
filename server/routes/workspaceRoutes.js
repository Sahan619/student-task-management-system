const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const router = express.Router();
const query = async (sql, values = []) => (await db.promise().query(sql, values))[0];
const isAdmin = id => (process.env.ADMIN_USER_IDS || '').split(',').map(s => s.trim()).filter(s => /^[1-9]\d*$/.test(s)).includes(String(id));
const getProfile = async id => {
    const [row] = await query('SELECT id, name, email, theme, reminder_days, notifications_enabled, focus_minutes, break_minutes FROM users WHERE id = ?', [id]);
    return row ? { ...row, isAdmin: isAdmin(row.id) } : null;
};
router.use(auth);
router.get('/profile', async (req, res) => {
    const profile = await getProfile(req.user.id);
    return profile ? res.json(profile) : res.status(401).json({ message: 'Account not found' });
});
router.put('/profile', async (req, res) => {
    const b = req.body || {};
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (!name || name.length > 100 || !['light', 'dark'].includes(b.theme) || !Number.isInteger(b.reminder_days) || b.reminder_days < 0 || b.reminder_days > 30 || typeof b.notifications_enabled !== 'boolean' || !Number.isInteger(b.focus_minutes) || b.focus_minutes < 1 || b.focus_minutes > 120 || !Number.isInteger(b.break_minutes) || b.break_minutes < 1 || b.break_minutes > 60) return res.status(400).json({ message: 'Invalid profile or settings' });
    await query('UPDATE users SET name=?, theme=?, reminder_days=?, notifications_enabled=?, focus_minutes=?, break_minutes=? WHERE id=?', [name,b.theme,b.reminder_days,b.notifications_enabled,b.focus_minutes,b.break_minutes,req.user.id]);
    const profile = await getProfile(req.user.id);
    return profile ? res.json(profile) : res.status(401).json({ message: 'Account not found' });
});
router.get('/focus', async (req, res) => {
    res.json(await query('SELECT session_id, duration_minutes, created_at FROM focus_sessions WHERE user_id = ? AND created_at >= NOW() - INTERVAL 8 DAY ORDER BY created_at DESC', [req.user.id]));
});
router.post('/focus', async (req, res) => {
    const { session_id, duration_minutes } = req.body || {};
    if (typeof session_id !== 'string' || !/^[a-zA-Z0-9_-]{16,64}$/.test(session_id) || !Number.isInteger(duration_minutes) || duration_minutes < 1 || duration_minutes > 120) return res.status(400).json({ message: 'Invalid focus session' });
    await query('INSERT INTO focus_sessions (user_id, session_id, duration_minutes) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE session_id = session_id', [req.user.id,session_id,duration_minutes]);
    res.status(200).json({ saved: true });
});
router.get('/admin', async (req, res) => {
    const profile = await getProfile(req.user.id);
    if (!profile?.isAdmin) return res.status(403).json({ message: 'Administrator access required' });
    const [[users], [tasks], [focus]] = await Promise.all([
        query('SELECT COUNT(*) AS users FROM users'),
        query('SELECT COUNT(*) AS tasks, COALESCE(SUM(completed = 1), 0) AS completed, COALESCE(SUM(COALESCE(completed,0) = 0 AND deadline < CURRENT_DATE),0) AS overdue FROM tasks'),
        query('SELECT COUNT(*) AS sessions, COALESCE(SUM(duration_minutes), 0) AS focus_minutes FROM focus_sessions')
    ]);
    res.json({ ...users, ...tasks, ...focus });
});
module.exports = router;
