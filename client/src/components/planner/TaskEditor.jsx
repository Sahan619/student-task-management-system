import { useState } from 'react';
import { dateValue } from '../../taskUtils';
import { stageOf, stagePatch, stageLabel, stages } from '../../plannerUtils';
export default function TaskEditor({ task, defaultDay, subjects, busy, onSave, onClose }) {
    const [form, setForm] = useState(() => ({ title: task?.title || '', description: task?.description || '', subject: task?.subject || '', deadline: dateValue(task?.deadline) || defaultDay || '', priority: task?.priority || 'Medium', stage: task ? stageOf(task) : 'todo', repeat_rule: task?.repeat_rule || 'none', checklist: task?.checklist || [] }));
    const [item, setItem] = useState('');
    const field = (key,value) => setForm(f => ({ ...f, [key]: value }));
    const addItem = () => { if (item.trim() && form.checklist.length < 30) { field('checklist', [...form.checklist, { text: item.trim(), done: false }]); setItem(''); } };
    const submit = e => {
        e.preventDefault();
        if (!form.title.trim()) return;
        const { stage, ...body } = form;
        onSave({ ...body, ...stagePatch(stage), deadline: body.deadline || null });
    };
    return <section className="planner-panel editor-panel"><div className="planner-heading"><div><span className="section-label">TASK DETAILS</span><h2>{task ? 'Edit task' : 'Create task'}</h2></div><button onClick={onClose} disabled={busy}>Close</button></div>
        <form className="planner-form" onSubmit={submit}>
            <label className="wide">Title<input autoFocus required maxLength={255} value={form.title} onChange={e => field('title', e.target.value)} placeholder="e.g. Review DevOps notes" /></label>
            <label className="wide">Description<textarea maxLength={3000} rows={3} value={form.description} onChange={e => field('description', e.target.value)} placeholder="What do you need to do?" /></label>
            <label>Subject / module<input list="subject-options" maxLength={100} value={form.subject} onChange={e => field('subject', e.target.value)} placeholder="e.g. Machine Learning" /><datalist id="subject-options">{subjects.map(s => <option key={s} value={s}/>)}</datalist></label>
            <label>Deadline<input type="date" min="1000-01-01" max="9999-12-31" required={form.repeat_rule !== 'none'} value={form.deadline} onChange={e => field('deadline', e.target.value)}/></label>
            <label>Priority<select value={form.priority} onChange={e => field('priority', e.target.value)}>{['Low','Medium','High'].map(p => <option key={p}>{p}</option>)}</select></label>
            <label>Status<select value={form.stage} onChange={e => field('stage', e.target.value)}>{stages.filter(s => task || form.repeat_rule === 'none' || s !== 'done').map(s => <option key={s} value={s}>{stageLabel[s]}</option>)}</select></label>
            <label>Repeat<select value={form.repeat_rule} onChange={e => { const rule = e.target.value; setForm(f => ({ ...f, repeat_rule: rule, stage: !task && rule !== 'none' && f.stage === 'done' ? 'todo' : f.stage })); }}><option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select><small>A new occurrence is created when you complete a repeating task.</small></label>
            <div className="wide editor-checklist"><h3>Subtasks / checklist</h3>{form.checklist.map((entry,i) => <div className="checklist-row" key={i}><label><input type="checkbox" checked={entry.done} onChange={e => field('checklist',form.checklist.map((x,j) => j === i ? { ...x, done: e.target.checked } : x))}/><span>{entry.text}</span></label><button type="button" onClick={() => field('checklist',form.checklist.filter((_,j) => i !== j))}>Remove</button></div>)}<div className="planner-actions"><input aria-label="New subtask" maxLength={150} value={item} onChange={e => setItem(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } }} placeholder="Add a checklist item"/><button type="button" onClick={addItem} disabled={!item.trim() || form.checklist.length >= 30}>Add item</button></div></div>
            <div className="wide planner-actions"><button className="planner-primary" disabled={busy || !form.title.trim()}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button><button type="button" onClick={onClose} disabled={busy}>Cancel</button></div>
        </form>
    </section>;
}
