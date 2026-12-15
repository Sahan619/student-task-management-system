import { useEffect, useState } from 'react';
import { request } from './api';
const newTimer = (mode, profile) => ({ mode, seconds: (mode === 'focus' ? profile.focus_minutes : profile.break_minutes) * 60, duration: mode === 'focus' ? profile.focus_minutes : profile.break_minutes, endAt: null, id: null, pending: false, finished: false });
function restore(key, profile) {
    try {
        const t = JSON.parse(localStorage.getItem(key));
        if (t && ['focus','break'].includes(t.mode) && Number.isFinite(t.seconds) && t.seconds >= 0 && t.seconds <= 7200 && (t.endAt === null || Number.isFinite(t.endAt))) return t;
    } catch { /* Ignore stale browser data. */ }
    return newTimer('focus', profile);
}
export default function FocusTimer({ profile, onLogout, onSession }) {
    const key = `stm-focus-${profile.id}`;
    const [timer, setTimer] = useState(() => restore(key, profile));
    const [clock, setClock] = useState(() => Date.now());
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [saving, setSaving] = useState(false);
    useEffect(() => { try { localStorage.setItem(key, JSON.stringify(timer)); } catch { /* Storage unavailable. */ } }, [key, timer]);
    useEffect(() => {
        if (!timer.endAt) return;
        const tick = () => {
            const now = Date.now(); setClock(now);
            if (timer.endAt <= now) setTimer(t => t.endAt && t.endAt <= now ? { ...t, seconds: 0, endAt: null, finished: true, pending: t.mode === 'focus' } : t);
        };
        const interval = setInterval(tick, 250);
        return () => clearInterval(interval);
    }, [timer.endAt]);
    useEffect(() => {
        if (!timer.pending) return;
        let active = true;
        request('/workspace/focus', { method: 'POST', body: { session_id: timer.id, duration_minutes: timer.duration }, onLogout }).then(() => {
            if (active) { setTimer(t => ({ ...t, pending: false })); setError(''); setSaving(false); onSession(); }
        }).catch(err => { if (active) { setError(err.message); setSaving(false); } });
        return () => { active = false; };
    }, [timer.pending, timer.id, timer.duration, attempt, onLogout, onSession]);
    const seconds = timer.endAt ? Math.max(0, Math.ceil((timer.endAt - clock) / 1000)) : timer.seconds;
    const reset = mode => { setError(''); setTimer(newTimer(mode, profile)); };
    const start = () => {
        const now = Date.now(); setClock(now);
        setTimer(t => ({ ...t, endAt: now + t.seconds * 1000, id: t.id || (globalThis.crypto?.randomUUID?.() ?? `${now}-${Math.random().toString(36).slice(2)}`), duration: t.duration || (t.mode === 'focus' ? profile.focus_minutes : profile.break_minutes) }));
    };
    const pause = () => setTimer(t => ({ ...t, seconds: Math.max(1, Math.ceil((t.endAt - Date.now()) / 1000)), endAt: null }));
    return <section className="planner-panel focus-panel">
        <div className="planner-heading"><div><span className="section-label">FOCUS STUDIO</span><h2>Pomodoro timer</h2><p>Work in focused sessions and take a real break.</p></div><span className="planner-chip">{profile.focus_minutes} / {profile.break_minutes} min</span></div>
        <div className="focus-mode"><button disabled={timer.pending || !!timer.endAt} className={timer.mode === 'focus' ? 'selected' : ''} onClick={() => reset('focus')}>Focus</button><button disabled={timer.pending || !!timer.endAt} className={timer.mode === 'break' ? 'selected' : ''} onClick={() => reset('break')}>Break</button></div>
        <div className="focus-clock" aria-live="off">{String(Math.floor(seconds / 60)).padStart(2,'0')}:{String(seconds % 60).padStart(2,'0')}</div>
        <p role="status">{timer.pending ? error ? 'Session finished; save is pending.' : 'Saving your completed session…' : timer.finished ? 'Session complete. Well done!' : timer.endAt ? 'Session in progress' : 'Ready when you are'}</p>
        {error && <p role="alert" className="planner-error">{error}</p>}
        <div className="planner-actions focus-controls">{timer.pending ? <button disabled={saving || !error} onClick={() => { setSaving(true); setAttempt(n => n + 1); }}>Retry save</button> : timer.finished ? <button onClick={() => reset(timer.mode === 'focus' ? 'break' : 'focus')}>Start {timer.mode === 'focus' ? 'a break' : 'focus session'}</button> : <><button className="planner-primary" onClick={timer.endAt ? pause : start}>{timer.endAt ? 'Pause' : 'Start'}</button><button onClick={() => reset(timer.mode)}>Reset</button></>}</div>
        <small>Timer state is saved in this browser; completed focus sessions count towards reports. Keep this browser open to record the session promptly.</small>
    </section>;
}
