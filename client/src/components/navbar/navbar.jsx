import './navbar.css';

export default function Navbar({ isLoggedIn, currentPage, onNavigate, onLogout }) {
    const pages = isLoggedIn ? [['dashboard','Dashboard'],['tasks','My tasks'],['about','About']] : [['home','Home'],['about','About'],['services','Features'],['contact','Contact']];
    return <nav className="navbar" aria-label="Main navigation">
        <button className="navbar-brand" onClick={() => onNavigate(isLoggedIn ? 'dashboard' : 'home')}>
            <span className="brand-short" aria-hidden="true">✓</span>
            <span className="brand-text"><strong>Student Task Manager</strong><small>Your study workspace</small></span>
        </button>
        <div className="navbar-links">
            {pages.map(([page,label]) => <button key={page} aria-current={currentPage === page ? 'page' : undefined} onClick={() => onNavigate(page)}>{label}</button>)}
            {isLoggedIn ? <button className="nav-logout" onClick={onLogout}>Log out</button> : <button className="nav-login" onClick={() => onNavigate('login')}>Sign in</button>}
        </div>
    </nav>;
}
