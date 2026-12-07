
document.addEventListener("DOMContentLoaded", () => {

    // ELEMENTS
    const taskList = document.getElementById("taskList");
    const emptyState = document.getElementById("emptyState");
    const taskModal = document.getElementById("taskModal");
    const taskForm = document.getElementById("taskForm");
    const searchInput = document.getElementById("searchInput");
    const sortSelect = document.getElementById("sortSelect");

    // APP STATE
    let tasks = [];

    try {
        const savedTasks = JSON.parse(
            localStorage.getItem("taskoraTasks") || "[]"
        );
        tasks = Array.isArray(savedTasks) ? savedTasks : [];
    } catch {
        tasks = [];
    }

    let currentFilter = "all";
    let selectedCategory = "all";
    let currentTab = "filter";
    let toastTimer;

    const filterNames = {
        all: "All Tasks",
        today: "Today's Tasks",
        upcoming: "Upcoming Tasks",
        completed: "Completed Tasks",
        pending: "Pending Tasks",
        important: "Important Tasks",
        overdue: "Overdue Tasks"
    };

    // DATE HELPERS
    function getToday() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function formatDate(dateString) {
        if (!dateString) return "";

        const [year, month, day] = dateString.split("-").map(Number);

        return new Date(year, month - 1, day).toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short", year: "numeric" }
        );
    }

    function isOverdue(task) {
        return !task.completed &&
            task.dueDate &&
            task.dueDate < getToday();
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // SAVE DATA
    function saveTasks() {
        try {
            localStorage.setItem("taskoraTasks", JSON.stringify(tasks));
        } catch {
            showToast("Unable to save tasks in this browser.");
        }
    }

    // NOTIFICATION
    function showToast(message) {
        const toast = document.getElementById("toast");

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 2500);
    }

    // DATE ON DASHBOARD
    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });

    // MODAL
    function openModal(task = null) {
        taskForm.reset();

        document.getElementById("taskId").value =
            task ? task.id : "";

        document.getElementById("modalTitle").textContent =
            task ? "Edit Task" : "Create New Task";

        document.getElementById("saveTaskBtn").textContent =
            task ? "Update Task" : "Save Task";

        document.getElementById("taskTitle").value =
            task ? task.title : "";

        document.getElementById("taskDescription").value =
            task ? task.description : "";

        document.getElementById("taskCategory").value =
            task ? task.category : "Work";

        document.getElementById("taskDate").value =
            task ? task.dueDate : getToday();

        document.getElementById("taskImportant").checked =
            task ? task.important : false;

        const priority = task ? task.priority : "Medium";

        const radio = document.querySelector(
            `input[name="priority"][value="${priority}"]`
        );

        if (radio) radio.checked = true;

        taskModal.classList.add("show");
        document.body.style.overflow = "hidden";

        document.getElementById("taskTitle").focus();
    }

    function closeModal() {
        taskModal.classList.remove("show");
        document.body.style.overflow = "";
        taskForm.reset();
    }

    document.getElementById("addTaskBtn").addEventListener(
        "click", () => openModal()
    );

    document.getElementById("emptyAddBtn").addEventListener(
        "click", () => openModal()
    );

    document.getElementById("closeModal").addEventListener(
        "click", closeModal
    );

    document.getElementById("cancelModal").addEventListener(
        "click", closeModal
    );

    taskModal.addEventListener("click", event => {
        if (event.target === taskModal) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    // ADD / UPDATE TASK
    taskForm.addEventListener("submit", event => {
        event.preventDefault();

        const id = document.getElementById("taskId").value;
        const title = document.getElementById("taskTitle").value.trim();
        const dueDate = document.getElementById("taskDate").value;

        if (!title || !dueDate) {
            showToast("Please fill in all required fields.");
            return;
        }

        const existingTask = tasks.find(task => task.id === id);

        const taskData = {
            id: id || (
                crypto.randomUUID
                    ? crypto.randomUUID()
                    : Date.now().toString()
            ),
            title,
            description: document.getElementById("taskDescription").value.trim(),
            category: document.getElementById("taskCategory").value,
            dueDate,
            priority: document.querySelector(
                'input[name="priority"]:checked'
            ).value,
            important: document.getElementById("taskImportant").checked,
            completed: existingTask ? existingTask.completed : false,
            createdAt: existingTask ? existingTask.createdAt : Date.now()
        };

        if (id && existingTask) {
            tasks = tasks.map(task =>
                task.id === id ? taskData : task
            );

            showToast("Task updated successfully!");
        } else {
            tasks.unshift(taskData);
            showToast("New task added successfully!");
        }

        saveTasks();

        // Make the task immediately visible
        currentFilter = "all";
        currentTab = "filter";
        selectedCategory = "all";
        searchInput.value = "";

        updateActiveNavigation();
        closeModal();
        renderApp();
    });

    // FILTER TASKS
    function getFilteredTasks() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        const today = getToday();

        return tasks.filter(task => {

            const matchesSearch =
                task.title.toLowerCase().includes(searchTerm) ||
                (task.description || "").toLowerCase().includes(searchTerm);

            const matchesCategory =
                selectedCategory === "all" ||
                task.category === selectedCategory;

            let matchesFilter = true;

            if (currentFilter === "today") {
                matchesFilter = task.dueDate === today;
            } else if (currentFilter === "upcoming") {
                matchesFilter =
                    task.dueDate > today && !task.completed;
            } else if (currentFilter === "completed") {
                matchesFilter = task.completed;
            } else if (currentFilter === "pending") {
                matchesFilter = !task.completed;
            } else if (currentFilter === "important") {
                matchesFilter = task.important;
            } else if (currentFilter === "overdue") {
                matchesFilter = isOverdue(task);
            }

            return matchesSearch && matchesCategory && matchesFilter;
        });
    }

    // SORT TASKS
    function sortTasks(list) {
        const sortType = sortSelect.value;

        return [...list].sort((a, b) => {
            if (sortType === "newest") {
                return b.createdAt - a.createdAt;
            }

            if (sortType === "oldest") {
                return a.createdAt - b.createdAt;
            }

            if (sortType === "date") {
                return a.dueDate.localeCompare(b.dueDate);
            }

            if (sortType === "priority") {
                const order = { High: 3, Medium: 2, Low: 1 };
                return order[b.priority] - order[a.priority];
            }

            return 0;
        });
    }

    // RENDER TASKS
    function renderTasks() {
        const filteredTasks = sortTasks(getFilteredTasks());

        document.getElementById("taskCount").textContent =
            `${filteredTasks.length} ${filteredTasks.length === 1 ? "task" : "tasks"}`;

        document.getElementById("taskHeading").textContent =
            currentTab === "category" && selectedCategory !== "all"
                ? `${selectedCategory} Tasks`
                : filterNames[currentFilter];

        const completedCount = tasks.filter(task => task.completed).length;
        const clearButton = document.getElementById("clearCompletedBtn");

        clearButton.classList.toggle("visible", completedCount > 0);
        clearButton.textContent = `Clear Completed (${completedCount})`;

        document.querySelectorAll(".quick-filter").forEach(button => {
            button.classList.toggle(
                "active",
                currentTab === "filter" &&
                button.dataset.quickFilter === currentFilter
            );
        });

        taskList.innerHTML = "";

        if (filteredTasks.length === 0) {
            emptyState.style.display = "block";
            taskList.style.display = "none";
        } else {
            emptyState.style.display = "none";
            taskList.style.display = "flex";
        }

        filteredTasks.forEach(task => {
            const overdue = isOverdue(task);

            const status = task.completed
                ? "Completed"
                : overdue
                    ? "Overdue"
                    : "Pending";

            const statusClass = task.completed
                ? "status-completed"
                : overdue
                    ? "status-overdue"
                    : "status-pending";

            const dueLabel = overdue
                ? `Overdue · ${formatDate(task.dueDate)}`
                : `Due ${formatDate(task.dueDate)}`;

            const card = document.createElement("div");

            card.className =
                `task-card ${task.completed ? "completed" : ""} ${overdue ? "overdue-card" : ""}`;

            card.innerHTML = `
                <input
                    type="checkbox"
                    class="task-check"
                    data-action="complete"
                    data-id="${escapeHTML(task.id)}"
                    ${task.completed ? "checked" : ""}
                    aria-label="Mark task complete"
                >

                <div class="task-main">

                    <div class="task-title-row">
                        <h3 class="task-title">
                            ${escapeHTML(task.title)}
                        </h3>

                        <span class="task-status ${statusClass}">
                            ${status}
                        </span>
                    </div>

                    ${task.description ? `
                        <p class="task-description">
                            ${escapeHTML(task.description)}
                        </p>
                    ` : ""}

                    <div class="task-meta">

                        <span class="task-tag">
                            ${escapeHTML(task.category)}
                        </span>

                        <span class="priority-tag ${escapeHTML(task.priority.toLowerCase())}">
                            ${escapeHTML(task.priority)} Priority
                        </span>

                        <span class="due-tag ${overdue ? "overdue" : ""}">
                            ${escapeHTML(dueLabel)}
                        </span>

                    </div>
                </div>

                <div class="task-actions">

                    <button
                        class="${task.important ? "task-star" : ""}"
                        data-action="important"
                        data-id="${escapeHTML(task.id)}"
                        title="Toggle important"
                        aria-label="Toggle important">
                        ${task.important ? "★" : "☆"}
                    </button>

                    <button
                        data-action="edit"
                        data-id="${escapeHTML(task.id)}"
                        title="Edit task"
                        aria-label="Edit task">
                        ✎
                    </button>

                    <button
                        data-action="delete"
                        data-id="${escapeHTML(task.id)}"
                        title="Delete task"
                        aria-label="Delete task">
                        ⌫
                    </button>

                </div>
            `;

            taskList.appendChild(card);
        });
    }

    // TASK ACTIONS
    taskList.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        const task = tasks.find(item => item.id === id);

        if (!task) return;

        if (action === "edit") {
            openModal(task);
        }

        if (action === "delete") {
            const confirmed = confirm(
                `Are you sure you want to delete "${task.title}"?`
            );

            if (!confirmed) return;

            tasks = tasks.filter(item => item.id !== id);

            saveTasks();
            renderApp();
            showToast("Task deleted successfully!");
        }

        if (action === "important") {
            task.important = !task.important;

            saveTasks();
            renderApp();

            showToast(
                task.important
                    ? "Marked as important!"
                    : "Removed from important!"
            );
        }
    });

    // COMPLETE TASK
    taskList.addEventListener("change", event => {
        const checkbox = event.target.closest(
            'input[data-action="complete"]'
        );

        if (!checkbox) return;

        const task = tasks.find(
            item => item.id === checkbox.dataset.id
        );

        if (!task) return;

        task.completed = checkbox.checked;

        saveTasks();
        renderApp();

        showToast(
            task.completed
                ? "Great job! Task completed."
                : "Task marked as pending."
        );
    });

    // SIDEBAR NAVIGATION
    function updateActiveNavigation() {
        document.querySelectorAll(".nav-item[data-filter]").forEach(item => {
            item.classList.toggle(
                "active",
                currentTab === "filter" &&
                item.dataset.filter === currentFilter
            );
        });

        document.querySelectorAll(".category-item").forEach(item => {
            item.classList.toggle(
                "active",
                currentTab === "category" &&
                item.dataset.category === selectedCategory
            );
        });
    }

    document.querySelectorAll(".nav-item[data-filter]").forEach(item => {
        item.addEventListener("click", () => {
            currentFilter = item.dataset.filter;
            currentTab = "filter";
            selectedCategory = "all";
            searchInput.value = "";

            updateActiveNavigation();
            renderApp();

            document.getElementById("sidebar").classList.remove("open");
        });
    });

    document.querySelectorAll(".category-item").forEach(item => {
        item.addEventListener("click", () => {
            selectedCategory = item.dataset.category;
            currentFilter = "all";
            currentTab = "category";
            searchInput.value = "";

            updateActiveNavigation();
            renderApp();

            document.getElementById("sidebar").classList.remove("open");
        });
    });

    // QUICK FILTERS
    document.querySelectorAll(".quick-filter").forEach(button => {
        button.addEventListener("click", () => {
            currentFilter = button.dataset.quickFilter;
            currentTab = "filter";
            selectedCategory = "all";

            updateActiveNavigation();
            renderApp();
        });
    });

    // CLEAR COMPLETED TASKS
    document.getElementById("clearCompletedBtn").addEventListener(
        "click", () => {

            const completedCount =
                tasks.filter(task => task.completed).length;

            if (completedCount === 0) {
                showToast("No completed tasks to clear.");
                return;
            }

            const confirmed = confirm(
                `Delete all ${completedCount} completed tasks?`
            );

            if (!confirmed) return;

            tasks = tasks.filter(task => !task.completed);

            saveTasks();
            renderApp();
            showToast("Completed tasks cleared!");
        }
    );

    // SEARCH AND SORT
    searchInput.addEventListener("input", renderApp);
    sortSelect.addEventListener("change", renderApp);

    // STATISTICS
    function updateStatistics() {
        const total = tasks.length;
        const completed = tasks.filter(task => task.completed).length;
        const pending = tasks.filter(task => !task.completed).length;
        const important = tasks.filter(task => task.important).length;

        document.getElementById("totalTasks").textContent = total;
        document.getElementById("completedTasks").textContent = completed;
        document.getElementById("pendingTasks").textContent = pending;
        document.getElementById("importantTasks").textContent = important;
    }

    // DAILY PROGRESS
    function updateProgress() {
        const todayTasks = tasks.filter(
            task => task.dueDate === getToday()
        );

        const completed = todayTasks.filter(
            task => task.completed
        ).length;

        const remaining = todayTasks.length - completed;

        const percentage = todayTasks.length
            ? Math.round((completed / todayTasks.length) * 100)
            : 0;

        document.getElementById("progressPercent").textContent =
            `${percentage}%`;

        document.getElementById("todayCompleted").textContent = completed;
        document.getElementById("todayRemaining").textContent = remaining;

        document.getElementById("progressCircle").style.background =
            `conic-gradient(var(--primary) ${percentage}%, #eeeaf7 ${percentage}%)`;
    }

    // UPCOMING DEADLINES
    function renderUpcoming() {
        const upcomingList = document.getElementById("upcomingList");

        const upcoming = tasks
            .filter(task =>
                !task.completed &&
                task.dueDate >= getToday()
            )
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .slice(0, 4);

        if (upcoming.length === 0) {
            upcomingList.innerHTML =
                '<p class="no-upcoming">No upcoming deadlines. You are all caught up!</p>';
            return;
        }

        upcomingList.innerHTML = upcoming.map(task => {
            const [year, month, day] =
                task.dueDate.split("-").map(Number);

            const monthName = new Date(year, month - 1, day)
                .toLocaleDateString("en-IN", { month: "short" });

            return `
                <div class="upcoming-item">

                    <div class="upcoming-date">
                        <strong>${day}</strong>
                        <span>${monthName}</span>
                    </div>

                    <div class="upcoming-info">
                        <h4>${escapeHTML(task.title)}</h4>
                        <p>
                            ${escapeHTML(task.category)} ·
                            ${escapeHTML(task.priority)} Priority
                        </p>
                    </div>

                </div>
            `;
        }).join("");
    }

    // MAIN RENDER FUNCTION
    function renderApp() {
        renderTasks();
        updateStatistics();
        updateProgress();
        renderUpcoming();
    }

    // DARK MODE
    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.getElementById("themeIcon");
    const themeText = document.getElementById("themeText");

    function applyTheme(theme) {
        const isDark = theme === "dark";

        document.body.classList.toggle("dark", isDark);

        themeIcon.textContent = isDark ? "☀" : "☾";
        themeText.textContent = isDark ? "Light Mode" : "Dark Mode";
    }

    applyTheme(localStorage.getItem("taskoraTheme") || "light");

    themeToggle.addEventListener("click", () => {
        const newTheme = document.body.classList.contains("dark")
            ? "light"
            : "dark";

        localStorage.setItem("taskoraTheme", newTheme);
        applyTheme(newTheme);
    });

    // MOBILE SIDEBAR
    document.getElementById("mobileMenu").addEventListener("click", () => {
        document.getElementById("sidebar").classList.toggle("open");
    });

    // MOTIVATIONAL QUOTES
    const quotes = [
        "The secret of getting ahead is getting started.",
        "Great things are done by a series of small things brought together.",
        "Believe you can and you're halfway there.",
        "It always seems impossible until it's done.",
        "Success is the sum of small efforts repeated day in and day out."
    ];

    document.getElementById("dailyQuote").textContent =
        quotes[new Date().getDate() % quotes.length];

    // INITIAL DASHBOARD
    updateActiveNavigation();
    renderApp();

});
