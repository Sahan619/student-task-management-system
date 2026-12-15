import { useEffect, useState } from 'react';
import API_URL from '../../api';
import { dateValue, deadlineStatus, summarizeTasks } from '../../taskUtils';
import './dashboard.css';

const dateLabel = (value) => new Date(`${dateValue(value)}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export default function Dashboard({ onNavigate, onLogout }) {
    const [now] = useState(() => new Date());
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    let name = 'Student';
    try { name = JSON.parse(localStorage.getItem('user'))?.name || name; } catch { /* malformed local data */ }

    useEffect(() => {
        const controller = new AbortController();
        fetch(`${API_URL}/tasks`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
            signal: controller.signal,
        }).then(async response => {
            if (response.status === 401) { onLogout(); return; }
            if (!response.ok) throw new Error('Could not load your tasks.');
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error('Unexpected server response.');
            setTasks(data);
            setError('');
        }).catch(err => {
            if (err.name !== 'AbortError') setError('Could not load your tasks. Check your connection and try again.');
        }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [onLogout, attempt]);

    const summary = summarizeTasks(tasks, now);
    const cards = [
        { label: 'Total tasks', value: summary.total, icon: '▤', tone: 'neutral', filter: 'all' },
        { label: 'Completed', value: summary.completed, icon: '✓', tone: 'green', filter: 'completed' },
        { label: 'Pending', value: summary.pending, icon: '◷', tone: 'amber', filter: 'pending' },
        { label: 'Overdue', value: summary.overdue.length, icon: '!', tone: 'red', filter: 'overdue' },
    ];
    const due = [...summary.overdue].sort((a,b) => dateValue(a.deadline).localeCompare(dateValue(b.deadline))).concat(summary.upcoming);

    return <section className="dashboard-page">
        <div className="dashboard-header">
            <div><span className="section-label">YOUR WORKSPACE</span><h1>Welcome, {name}</h1><p>{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · Plan your studies with confidence.</p></div>
            <button className="dash-primary" onClick={() => onNavigate('tasks', 'all', true)}>+ New task</button>
        </div>
        {loading ? <div className="dash-state" role="status">Loading your workspace…</div> : error ? <div className="dash-state" role="alert"><p>{error}</p><button className="dash-primary" onClick={() => { setLoading(true); setAttempt(n => n + 1); }}>Try again</button></div> : <>
            <div className="dashboard-grid">
                {cards.map(card => <button className="dashboard-stat" key={card.label} onClick={() => onNavigate('tasks', card.filter)}>
                    <span className={`dashboard-icon ${card.tone}`} aria-hidden="true">{card.icon}</span><span>{card.label}</span><strong>{card.value}</strong><small>View tasks →</small>
                </button>)}
            </div>
            <div className="dashboard-panels">
                <section className="dashboard-panel">
                    <div className="panel-heading"><div><span className="section-label">OVERVIEW</span><h2>Completion progress</h2></div></div>
                    <div className="progress-visual">
                        <div className="progress-ring" style={{'--progress': `${summary.percent}%`}}><div><strong>{summary.percent}%</strong><small>complete</small></div></div>
                        <div className="progress-details"><strong>{summary.completed} of {summary.total} tasks completed</strong><p>{summary.total === 0 ? 'Create your first task to get started.' : summary.pending === 0 ? 'All tasks completed. Great work!' : `${summary.pending} tasks remaining, ${summary.high} high priority.`}</p><button className="dash-link" onClick={() => onNavigate('tasks', 'pending')}>Review pending tasks →</button></div>
                    </div>
                </section>
                <section className="dashboard-panel">
                    <div className="panel-heading"><div><span className="section-label">PLAN AHEAD</span><h2>Deadline watch</h2></div><span className="dash-count">{due.length}</span></div>
                    <p className="panel-description">Overdue tasks and deadlines in the next 7 days.</p>
                    {due.length ? <ul className="deadline-list">{due.slice(0, 5).map(task => <li key={task.id}><div className="deadline-date">{dateLabel(task.deadline)}</div><div className="deadline-title"><strong>{task.title}</strong><small>{task.priority} priority</small></div><span className={`deadline-badge ${deadlineStatus(task, now)}`}>{deadlineStatus(task, now) === 'overdue' ? 'Overdue' : deadlineStatus(task, now) === 'today' ? 'Today' : 'Upcoming'}</span></li>)}</ul> : <div className="dash-empty"><span aria-hidden="true">✓</span><strong>No urgent deadlines</strong><p>You're all caught up for the week.</p></div>}
                    <button className="dash-link" onClick={() => onNavigate('tasks', 'due')}>View deadline tasks →</button>
                </section>
            </div>
        </>}
    </section>;
}
