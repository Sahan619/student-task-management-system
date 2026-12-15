CREATE DATABASE IF NOT EXISTS student_task_management;
USE student_task_management;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    theme VARCHAR(10) NOT NULL DEFAULT 'light',
    reminder_days INT NOT NULL DEFAULT 7,
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    focus_minutes INT NOT NULL DEFAULT 25,
    break_minutes INT NOT NULL DEFAULT 5,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    deadline DATE NULL,
    priority VARCHAR(20) DEFAULT 'Medium',
    completed BOOLEAN DEFAULT FALSE,
    subject VARCHAR(100) NOT NULL DEFAULT '',
    in_progress BOOLEAN NOT NULL DEFAULT FALSE,
    repeat_rule VARCHAR(10) NOT NULL DEFAULT 'none',
    repeat_generated BOOLEAN NOT NULL DEFAULT FALSE,
    checklist JSON NULL,
    completed_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS focus_sessions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id VARCHAR(64) NOT NULL,
    duration_minutes INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY focus_session_user (user_id, session_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
