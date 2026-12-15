import './home.css';

export default function Home({ onNavigate, isLoggedIn }) {
    return <section className="home-page">
        <div className="home-hero">
            <div className="home-copy"><span className="home-badge">YOUR ACADEMIC WORKSPACE</span><h1>Less stress.<br/><span>More progress.</span></h1><p className="home-description">Organize your assignments, stay ahead of deadlines and track your academic progress—all in one simple workspace.</p><div className="home-actions"><button className="home-button" onClick={() => onNavigate(isLoggedIn ? 'dashboard' : 'register')}>{isLoggedIn ? 'Go to dashboard' : 'Get started'} →</button>{!isLoggedIn && <button className="home-secondary" onClick={() => onNavigate('login')}>Sign in</button>}</div></div>
            <div className="home-preview" aria-label="Illustrative task dashboard preview"><div className="preview-header"><span>MY STUDY PLAN</span><small>Example workspace</small></div><div className="preview-progress"><div><strong>Study progress</strong><b>67%</b></div><div className="preview-track"><span/></div><small>2 of 3 sample tasks complete</small></div><div className="preview-task"><span className="preview-check done">✓</span><div><strong>Review lecture notes</strong><small>Completed</small></div></div><div className="preview-task"><span className="preview-check done">✓</span><div><strong>Practice quiz</strong><small>Completed</small></div></div><div className="preview-task"><span className="preview-check">○</span><div><strong>Submit assignment</strong><small>High priority</small></div><span className="preview-tag">Pending</span></div></div>
        </div>
        <div className="home-features">{[['✓','Manage tasks','Keep assignments and study goals in one place.'],['◷','Track deadlines','Identify overdue tasks and plan the week ahead.'],['↗','See progress','Monitor completion and prioritize your work.']].map(([icon,title,description]) => <div className="home-feature" key={title}><div className="feature-icon" aria-hidden="true">{icon}</div><h2>{title}</h2><p>{description}</p></div>)}</div>
    </section>;
}
