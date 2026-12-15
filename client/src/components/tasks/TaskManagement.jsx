import { useEffect, useMemo, useState } from "react";
import "./tasks.css";
import API_URL from "../../api";

import { isTaskCompleted, dateValue, deadlineStatus, summarizeTasks } from "../../taskUtils";

const TASKS_URL = `${API_URL}/tasks`;

function TaskManagement({ onSessionExpired, initialFilter = "all", focusForm = false }) {
    const [tasks, setTasks] = useState([]);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [deadline, setDeadline] = useState("");
    const [priority, setPriority] = useState("Medium");
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [statusFilter, setStatusFilter] = useState(initialFilter);
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("created-desc");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [loadingTasks, setLoadingTasks] = useState(true);
    const [busyTask, setBusyTask] = useState(null);

    useEffect(() => {
        if (focusForm) document.getElementById("title")?.focus();
    }, [focusForm]);

    useEffect(() => {
        let cancelled = false;

        async function fetchTasks() {
            try {
                const token = localStorage.getItem("token");

                if (!token) {
                    if (!cancelled) {
                        setMessage("Please login first.");
                        setLoadingTasks(false);
                    }
                    return;
                }

                const response = await fetch(TASKS_URL, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await response.json();

                if (cancelled) return;

                if (response.status === 401) {
                    onSessionExpired();
                    return;
                }

                if (!response.ok) {
                    setMessage(data.message || "Failed to fetch tasks");
                    return;
                }

                setTasks(data);
                setMessage("");
            } catch (error) {
                if (!cancelled) {
                    console.error("FETCH TASKS ERROR:", error);
                    setMessage("Unable to connect to the server.");
                }
            } finally {
                if (!cancelled) setLoadingTasks(false);
            }
        }

        fetchTasks();

        return () => {
            cancelled = true;
        };
    }, [onSessionExpired]);

    const filteredTasks = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();
        const filtered = tasks.filter((task) => {
            const completed = isTaskCompleted(task);
            const matchesStatus = statusFilter === "all" ||
                (statusFilter === "completed" ? completed :
                    statusFilter === "pending" ? !completed :
                    statusFilter === "overdue" ? deadlineStatus(task) === "overdue" :
                    ["overdue", "today", "upcoming"].includes(deadlineStatus(task)));
            const matchesPriority = priorityFilter === "all" ||
                task.priority === priorityFilter;
            const matchesSearch = !normalizedSearch ||
                `${task.title} ${task.description || ""}`.toLowerCase().includes(normalizedSearch);

            return matchesStatus && matchesPriority && matchesSearch;
        });

        return filtered.sort((left, right) => {
            if (sort.startsWith("deadline")) {
                const leftDate = dateValue(left.deadline);
                const rightDate = dateValue(right.deadline);
                if (!leftDate) return rightDate ? 1 : 0;
                if (!rightDate) return -1;
                return sort === "deadline-asc"
                    ? leftDate.localeCompare(rightDate)
                    : rightDate.localeCompare(leftDate);
            }

            const leftDate = String(left.created_at || "");
            const rightDate = String(right.created_at || "");
            return sort === "created-asc"
                ? leftDate.localeCompare(rightDate)
                : rightDate.localeCompare(leftDate);
        });
    }, [tasks, statusFilter, priorityFilter, search, sort]);

    const { completed: completedCount, pending: pendingCount, overdue } = summarizeTasks(tasks);

    const handleUnauthorized = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        onSessionExpired();
    };

    const resetForm = () => {
        setTitle("");
        setDescription("");
        setDeadline("");
        setPriority("Medium");
        setEditingTaskId(null);
    };

    const handleSaveTask = async (e) => {
        e.preventDefault();
        if (loading || loadingTasks || busyTask !== null) return;
        setMessage("");

        if (!title.trim()) {
            setMessage("Task title is required.");
            return;
        }

        const token = localStorage.getItem("token");
        if (!token) {
            setMessage("Please login first.");
            return;
        }

        const editingTask = tasks.find((task) => task.id === editingTaskId);
        const isEditing = editingTaskId !== null;

        try {
            setLoading(true);
            const response = await fetch(
                isEditing ? `${TASKS_URL}/${editingTaskId}` : TASKS_URL,
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        title: title.trim(),
                        description,
                        deadline: deadline || null,
                        priority,
                    }),
                }
            );
            const data = await response.json();

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!response.ok) {
                setMessage(data.message || `Failed to ${isEditing ? "update" : "create"} task`);
                return;
            }

            if (isEditing) {
                setTasks((previousTasks) => previousTasks.map((task) =>
                    task.id === editingTaskId
                        ? {
                            ...task,
                            title: title.trim(),
                            description,
                            deadline: deadline || null,
                            priority,
                            completed: editingTask ? editingTask.completed : 0,
                        }
                        : task
                ));
            } else {
                setTasks((previousTasks) => [
                    { ...data.task, created_at: new Date().toISOString() },
                    ...previousTasks,
                ]);
            }

            resetForm();
            setMessage(isEditing ? "Task updated successfully." : "Task created successfully.");
        } catch (error) {
            console.error("SAVE TASK ERROR:", error);
            setMessage("Unable to connect to the server.");
        } finally {
            setLoading(false);
        }
    };

    const handleEditTask = (task) => {
        setEditingTaskId(task.id);
        setTitle(task.title);
        setDescription(task.description || "");
        setDeadline(dateValue(task.deadline));
        setPriority(task.priority || "Medium");
        setMessage("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleToggleTask = async (task) => {
        if (busyTask !== null || loading) return;
        const token = localStorage.getItem("token");
        if (!token) {
            setMessage("Please login first.");
            return;
        }

        try {
            setBusyTask(task.id);
            const response = await fetch(`${TASKS_URL}/${task.id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ completed: !isTaskCompleted(task) }),
            });
            const data = await response.json();

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!response.ok) {
                setMessage(data.message || "Failed to update task");
                return;
            }

            setTasks((previousTasks) => previousTasks.map((item) =>
                item.id === task.id
                    ? { ...item, completed: !isTaskCompleted(task) }
                    : item
            ));
            setMessage("Task updated successfully.");
        } catch (error) {
            console.error("UPDATE TASK ERROR:", error);
            setMessage("Unable to connect to the server.");
        } finally { setBusyTask(null); }
    };

    const handleDeleteTask = async (taskId) => {
        if (busyTask !== null || loading || !window.confirm("Delete this task permanently?")) return;
        const token = localStorage.getItem("token");
        if (!token) {
            setMessage("Please login first.");
            return;
        }

        try {
            setBusyTask(taskId);
            const response = await fetch(`${TASKS_URL}/${taskId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!response.ok) {
                setMessage(data.message || "Failed to delete task");
                return;
            }

            setTasks((previousTasks) =>
                previousTasks.filter((task) => task.id !== taskId)
            );
            if (editingTaskId === taskId) resetForm();
            setMessage("Task deleted successfully.");
        } catch (error) {
            console.error("DELETE TASK ERROR:", error);
            setMessage("Unable to connect to the server.");
        } finally { setBusyTask(null); }
    };

    return (
        <div className="task-container">
            <span className="section-label">YOUR WORKSPACE</span>
            <h1>My tasks</h1>
            <p className="task-intro">Organize assignments, deadlines and everyday study goals.</p>

            {message && <p role="status">{message}</p>}

            <form onSubmit={handleSaveTask}>
                <h2 className="task-form-heading">{editingTaskId === null ? "Create a task" : "Edit task"}</h2>
                <div>
                    <label htmlFor="title">Task title</label>
                    <input
                        id="title"
                        type="text"
                        maxLength={255}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Enter task title"
                        required
                    />
                </div>

                <div>
                    <label htmlFor="description">Description</label>
                    <textarea
                        id="description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Enter task description"
                    />
                </div>

                <div>
                    <label htmlFor="deadline">Deadline</label>
                    <input
                        id="deadline"
                        type="date"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                    />
                </div>

                <div>
                    <label htmlFor="priority">Priority</label>
                    <select
                        id="priority"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                    >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                    </select>
                </div>

                <button type="submit" disabled={loading || loadingTasks || busyTask !== null}>
                    {loading
                        ? (editingTaskId === null ? "Creating..." : "Saving...")
                        : (editingTaskId === null ? "Add Task" : "Save Changes")}
                </button>
                {editingTaskId !== null && (
                    <button type="button" className="task-cancel-button" onClick={resetForm}>
                        Cancel Edit
                    </button>
                )}
            </form>

            <section>
                <h2>Your Tasks</h2>
                <div className="task-counts" aria-live="polite">
                    <span>Total: {tasks.length}</span>
                    <span>Pending: {pendingCount}</span>
                    <span>Completed: {completedCount}</span>
                    <span className="task-overdue">Overdue: {overdue.length}</span>
                </div>

                <div className="task-filters">
                    <div>
                        <label htmlFor="task-search">Search tasks</label>
                        <input
                            id="task-search"
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search tasks"
                        />
                    </div>
                    <div>
                        <label htmlFor="status-filter">Completion</label>
                        <select
                            id="status-filter"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All</option>
                            <option value="pending">Pending</option>
                            <option value="completed">Completed</option>
                            <option value="overdue">Overdue</option>
                            <option value="due">Due within 7 days / overdue</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="priority-filter">Priority</label>
                        <select
                            id="priority-filter"
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                        >
                            <option value="all">All priorities</option>
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="task-sort">Sort by</label>
                        <select
                            id="task-sort"
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                        >
                            <option value="deadline-asc">Deadline (earliest)</option>
                            <option value="deadline-desc">Deadline (latest)</option>
                            <option value="created-desc">Created (newest)</option>
                            <option value="created-asc">Created (oldest)</option>
                        </select>
                    </div>
                </div>

                {loadingTasks ? (
                    <p>Loading tasks...</p>
                ) : filteredTasks.length === 0 ? (
                    <p>{tasks.length === 0 ? "No tasks yet. Create your first task above." : "No tasks match these filters."}</p>
                ) : (
                    <ul>
                        {filteredTasks.map((task) => {
                            const completed = isTaskCompleted(task);
                            const taskDeadline = dateValue(task.deadline);
                            const status = deadlineStatus(task);

                            return (
                                <li key={task.id} className={`task-card ${completed ? "is-completed" : ""}`}>
                                    <h3>
                                        {task.title}
                                    </h3>
                                    <div className="task-tags"><span className={`priority-tag ${String(task.priority).toLowerCase()}`}>{task.priority} priority</span><span className={`status-tag ${status}`}>{completed ? "Completed" : status === "overdue" ? "Overdue" : status === "today" ? "Due today" : "Pending"}</span></div>
                                    <p>{task.description || "No description"}</p>
                                    <p>
                                        Deadline: {taskDeadline || "Not set"}

                                    </p>

                                    <button type="button" disabled={loading || busyTask !== null} onClick={() => handleEditTask(task)}>
                                        Edit
                                    </button>
                                    <button type="button" disabled={loading || busyTask !== null} onClick={() => handleToggleTask(task)}>
                                        {completed ? "Mark Incomplete" : "Mark Complete"}
                                    </button>
                                    <button type="button" disabled={loading || busyTask !== null} onClick={() => handleDeleteTask(task.id)}>
                                        Delete
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
}

export default TaskManagement;
