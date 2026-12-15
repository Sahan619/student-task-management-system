import { useCallback, useEffect, useState } from "react";

import Login from "./components/auth/Login";
import Register from "./components/auth/Register";
import Navbar from "./components/navbar/navbar";
import Home from "./components/home/Home";
import Dashboard from "./components/dashboard/Dashboard";
import Services from "./components/services/Services";
import Planner from "./components/planner/Planner";
import { request } from "./components/planner/api";

import "./App.css";

function App() {
    const [page, setPage] = useState(() => localStorage.getItem("token") ? "dashboard" : "home");

    const [isLoggedIn, setIsLoggedIn] = useState(
        !!localStorage.getItem("token")
    );

    const [profile, setProfile] = useState(null);
    const [profileError, setProfileError] = useState("");
    const [profileAttempt, setProfileAttempt] = useState(0);
    const applyProfile = useCallback(data => {
        setProfile(data);
        localStorage.setItem("user", JSON.stringify({ id: data.id, name: data.name, email: data.email }));
    }, []);
    const [taskFilter, setTaskFilter] = useState("all");
    const [focusTaskForm, setFocusTaskForm] = useState(false);

    const handleLoginSuccess = () => {
        setIsLoggedIn(true);
        setPage("dashboard");
    };

    const handleLogout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setProfile(null);
        setProfileError("");
        setIsLoggedIn(false);
        setPage("home");
    }, []);

    useEffect(() => {
        if (!isLoggedIn) return;
        const c = new AbortController();
        request("/workspace/profile", { signal: c.signal, onLogout: handleLogout }).then(data => {
            if (!c.signal.aborted) { applyProfile(data); setProfileError(""); }
        }).catch(err => { if (!c.signal.aborted) setProfileError(err.message); });
        return () => c.abort();
    }, [isLoggedIn, profileAttempt, handleLogout, applyProfile]);
    useEffect(() => {
        document.documentElement.dataset.theme = isLoggedIn && profile?.theme === "dark" ? "dark" : "light";
    }, [isLoggedIn, profile?.theme]);

    const navigate = (targetPage, filter = "all", focusForm = false) => {
        if (targetPage === "tasks") { setTaskFilter(filter); setFocusTaskForm(focusForm); }
        setPage(targetPage);

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    return (
        <div className="app">

            <Navbar
                isLoggedIn={isLoggedIn}
                currentPage={page}
                onNavigate={navigate}
                onLogout={handleLogout}
            />

            <main>

                {page === "home" && (
                    <Home onNavigate={navigate} isLoggedIn={isLoggedIn} />
                )}

                {page === "login" && (
                    <Login
                        onLoginSuccess={handleLoginSuccess}
                        onRegister={() => navigate("register")}
                    />
                )}

                {page === "register" && (
                    <Register
                        onRegisterSuccess={() => navigate("login")}
                        onLoginClick={() => navigate("login")}
                    />
                )}

                {page === "dashboard" && isLoggedIn && (
                    <Dashboard
                        onNavigate={navigate}
                        onLogout={handleLogout}
                    />
                )}

                {page === "tasks" && isLoggedIn && (
                    <Planner key={taskFilter} initialFilter={taskFilter} focusForm={focusTaskForm} profile={profile} profileError={profileError} retryProfile={() => setProfileAttempt(n => n + 1)} onProfile={applyProfile} onLogout={handleLogout} />
                )}

                {page === "services" && (
                    <Services />
                )}

                {page === "about" && (
                    <AboutPage />
                )}

                {page === "contact" && (
                    <ContactPage />
                )}

            </main>

            <footer className="app-footer"><strong>Student Task Manager</strong><span>Plan. Focus. Achieve.</span></footer>
        </div>
    );
}


/* ABOUT PAGE */

function AboutPage() {
    return (
        <section className="simple-page">

            <span className="section-label">
                ABOUT THE SYSTEM
            </span>

            <h1>
                Everything Students Need In One Place
            </h1>

            <p>
                Student Task Management System is designed
                to help students organize their academic
                responsibilities, manage tasks, and keep
                track of their progress from one simple
                platform.
            </p>

            <div className="info-grid">

                <div className="info-card">
                    <div className="info-icon">🔐</div>

                    <h2>Secure Authentication</h2>

                    <p>
                        Students can register and securely
                        log in to their personal accounts.
                    </p>
                </div>

                <div className="info-card">
                    <div className="info-icon">✓</div>

                    <h2>Task Organization</h2>

                    <p>
                        Create, update, delete, and complete
                        academic tasks in an organized way.
                    </p>
                </div>

            </div>

        </section>
    );
}


/* CONTACT PAGE */

function ContactPage() {
    return (
        <section className="simple-page contact-page">

            <span className="section-label">
                CONTACT US
            </span>

            <h1>
                We're Here To Help
            </h1>

            <p>
                Have questions? Contact our team.
            </p>

            <div className="contact-grid">

                <div className="contact-card">
                    <h2>Project team</h2>

                    <p>
                        Contact your project team or course administrator.
                    </p>
                </div>

                <div className="contact-card">
                    <h2>Support</h2>

                    <p>
                        We're here to help you.
                    </p>
                </div>

            </div>

        </section>
    );
}

export default App;
