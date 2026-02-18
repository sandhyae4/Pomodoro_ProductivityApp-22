// ==================== STATE MANAGEMENT ====================
const state = {
    currentMode: 'focus',
    timeLeft: 25 * 60,
    isRunning: false,
    currentTask: null,
    settings: {
        focusDuration: 25,
        shortBreakDuration: 5,
        longBreakDuration: 15,
        autoStartBreaks: false,
        autoStartPomodoros: false,
        soundEnabled: true
    },
    tasks: [],
    sessions: {
        today: { pomodoros: 0, focusTime: 0, breaks: 0 },
        history: []
    },
    streak: 0
};

const quotes = [
    "Focus is the gateway to thinking clearly.",
    "The secret of getting ahead is getting started.",
    "Productivity is never an accident.",
    "Small progress is still progress.",
    "Stay focused and never give up.",
    "Success is the sum of small efforts repeated.",
    "Do something today that your future self will thank you for."
];

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
    loadFromStorage();
    initializeUI();
    initializeEventListeners();
    updateDisplay();
    updateAnalytics();
    rotateQuote();
    checkDailyReset();
    setInterval(rotateQuote, 30000);
});

// ==================== STORAGE ====================
function loadFromStorage() {
    const saved = localStorage.getItem('pomodoroState');
    if (saved) {
        const data = JSON.parse(saved);
        state.settings = { ...state.settings, ...data.settings };
        state.tasks = data.tasks || [];
        state.sessions = data.sessions || state.sessions;
        state.streak = data.streak || 0;
    }
}

function saveToStorage() {
    localStorage.setItem('pomodoroState', JSON.stringify({
        settings: state.settings,
        tasks: state.tasks,
        sessions: state.sessions,
        streak: state.streak,
        lastSave: new Date().toISOString()
    }));
}

function checkDailyReset() {
    const lastSave = localStorage.getItem('lastDate');
    const today = new Date().toDateString();
    
    if (lastSave !== today) {
        if (state.sessions.today.pomodoros > 0) {
            state.sessions.history.push({
                date: lastSave || today,
                ...state.sessions.today
            });
        }
        state.sessions.today = { pomodoros: 0, focusTime: 0, breaks: 0 };
        localStorage.setItem('lastDate', today);
        saveToStorage();
    }
}

// ==================== UI INITIALIZATION ====================
function initializeUI() {
    renderTasks();
    updateSessionStats();
    document.getElementById('streakCount').textContent = state.streak;
    
    // Load settings
    document.getElementById('focusDuration').value = state.settings.focusDuration;
    document.getElementById('shortBreakDuration').value = state.settings.shortBreakDuration;
    document.getElementById('longBreakDuration').value = state.settings.longBreakDuration;
    document.getElementById('autoStartBreaks').checked = state.settings.autoStartBreaks;
    document.getElementById('autoStartPomodoros').checked = state.settings.autoStartPomodoros;
    document.getElementById('soundEnabled').checked = state.settings.soundEnabled;
}

// ==================== EVENT LISTENERS ====================
function initializeEventListeners() {
    // Timer controls
    document.getElementById('startBtn').addEventListener('click', startTimer);
    document.getElementById('pauseBtn').addEventListener('click', pauseTimer);
    document.getElementById('resetBtn').addEventListener('click', resetTimer);
    
    // Mode selection
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => switchMode(btn.dataset.mode));
    });
    
    // Task management
    document.getElementById('addTaskBtn').addEventListener('click', addTask);
    document.getElementById('taskInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });
    
    // Navigation
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('settingsBtn').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.add('active');
    });
    document.getElementById('closeSettings').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.remove('active');
    });
    document.getElementById('saveSettings').addEventListener('click', saveSettings);
    
    document.getElementById('analyticsBtn').addEventListener('click', () => {
        const panel = document.getElementById('analyticsPanel');
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    });
    
    document.getElementById('analyticsFilter').addEventListener('change', updateAnalytics);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
            e.preventDefault();
            state.isRunning ? pauseTimer() : startTimer();
        }
    });
}

// ==================== TIMER LOGIC ====================
let timerInterval;

function startTimer() {
    if (state.isRunning) return;
    
    state.isRunning = true;
    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('pauseBtn').style.display = 'inline-block';
    
    timerInterval = setInterval(() => {
        state.timeLeft--;
        updateDisplay();
        
        if (state.timeLeft <= 0) {
            completeSession();
        }
    }, 1000);
}

function pauseTimer() {
    state.isRunning = false;
    clearInterval(timerInterval);
    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('pauseBtn').style.display = 'none';
}

function resetTimer() {
    pauseTimer();
    state.timeLeft = getDurationForMode(state.currentMode);
    updateDisplay();
}

function completeSession() {
    pauseTimer();
    playSound();
    
    if (state.currentMode === 'focus') {
        state.sessions.today.pomodoros++;
        state.sessions.today.focusTime += state.settings.focusDuration;
        
        if (state.currentTask) {
            const task = state.tasks.find(t => t.id === state.currentTask);
            if (task) {
                task.completed++;
                if (task.completed >= task.total) {
                    showAchievement('🎉 Task Completed!');
                    triggerConfetti();
                }
            }
        }
        
        updateStreak();
        switchMode('short');
        
        if (state.settings.autoStartBreaks) {
            setTimeout(startTimer, 1000);
        }
    } else {
        state.sessions.today.breaks++;
        switchMode('focus');
        
        if (state.settings.autoStartPomodoros) {
            setTimeout(startTimer, 1000);
        }
    }
    
    updateSessionStats();
    renderTasks();
    saveToStorage();
}

function switchMode(mode) {
    state.currentMode = mode;
    state.timeLeft = getDurationForMode(mode);
    
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    
    const labels = { focus: 'Focus Time', short: 'Short Break', long: 'Long Break' };
    document.getElementById('timerLabel').textContent = labels[mode];
    
    updateDisplay();
}

function getDurationForMode(mode) {
    const durations = {
        focus: state.settings.focusDuration,
        short: state.settings.shortBreakDuration,
        long: state.settings.longBreakDuration
    };
    return durations[mode] * 60;
}

function updateDisplay() {
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = state.timeLeft % 60;
    document.getElementById('timerDisplay').textContent = 
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    // Update progress ring
    const totalTime = getDurationForMode(state.currentMode);
    const progress = (totalTime - state.timeLeft) / totalTime;
    const circumference = 2 * Math.PI * 130;
    const offset = circumference - (progress * circumference);
    
    const circle = document.querySelector('.progress-ring-circle');
    circle.style.strokeDashoffset = offset;
    
    // Update page title
    document.title = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} - Pomodoro`;
}

function playSound() {
    if (!state.settings.soundEnabled) return;
    
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
}

// ==================== TASK MANAGEMENT ====================
function addTask() {
    const input = document.getElementById('taskInput');
    const pomodorosInput = document.getElementById('taskPomodoros');
    const title = input.value.trim();
    const total = parseInt(pomodorosInput.value) || 1;
    
    if (!title) return;
    
    const task = {
        id: Date.now(),
        title,
        total,
        completed: 0,
        done: false
    };
    
    state.tasks.unshift(task);
    input.value = '';
    pomodorosInput.value = 1;
    
    renderTasks();
    saveToStorage();
}

function renderTasks() {
    const container = document.getElementById('taskList');
    container.innerHTML = '';
    
    state.tasks.forEach(task => {
        const div = document.createElement('div');
        div.className = `task-item ${task.id === state.currentTask ? 'active' : ''} ${task.done ? 'completed' : ''}`;
        div.innerHTML = `
            <input type="checkbox" class="task-checkbox" ${task.done ? 'checked' : ''} 
                   onchange="toggleTaskDone(${task.id})">
            <div class="task-content">
                <div class="task-title ${task.done ? 'completed' : ''}">${task.title}</div>
                <div class="task-progress">🍅 ${task.completed}/${task.total}</div>
            </div>
            <div class="task-actions">
                <button class="task-btn" onclick="setActiveTask(${task.id})" title="Set Active">▶️</button>
                <button class="task-btn" onclick="deleteTask(${task.id})" title="Delete">🗑️</button>
            </div>
        `;
        container.appendChild(div);
    });
}

function toggleTaskDone(id) {
    const task = state.tasks.find(t => t.id === id);
    if (task) {
        task.done = !task.done;
        if (task.done && task.id === state.currentTask) {
            state.currentTask = null;
        }
        renderTasks();
        saveToStorage();
        updateAnalytics();
    }
}

function setActiveTask(id) {
    state.currentTask = state.currentTask === id ? null : id;
    renderTasks();
    saveToStorage();
}

function deleteTask(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    if (state.currentTask === id) {
        state.currentTask = null;
    }
    renderTasks();
    saveToStorage();
    updateAnalytics();
}

// ==================== SESSION STATS ====================
function updateSessionStats() {
    document.getElementById('todayPomodoros').textContent = state.sessions.today.pomodoros;
    document.getElementById('todayFocusTime').textContent = `${state.sessions.today.focusTime}m`;
    document.getElementById('todayBreaks').textContent = state.sessions.today.breaks;
}

function updateStreak() {
    const today = new Date().toDateString();
    const lastDate = localStorage.getItem('lastStreakDate');
    
    if (lastDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        
        if (lastDate === yesterday.toDateString()) {
            state.streak++;
        } else if (!lastDate) {
            state.streak = 1;
        } else {
            state.streak = 1;
        }
        
        localStorage.setItem('lastStreakDate', today);
        document.getElementById('streakCount').textContent = state.streak;
        
        if (state.streak > 1) {
            showAchievement(`🔥 ${state.streak} Day Streak!`);
        }
    }
}

// ==================== ANALYTICS ====================
let charts = {};

function updateAnalytics() {
    const filter = document.getElementById('analyticsFilter').value;
    const data = getFilteredData(filter);
    
    // Summary cards
    const totalMinutes = data.reduce((sum, d) => sum + d.focusTime, 0);
    const avgPomodoros = data.length > 0 ? Math.round(data.reduce((sum, d) => sum + d.pomodoros, 0) / data.length) : 0;
    const completedTasks = state.tasks.filter(t => t.done).length;
    const totalTasks = state.tasks.length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    document.getElementById('totalMinutes').textContent = totalMinutes;
    document.getElementById('avgPomodoros').textContent = avgPomodoros;
    document.getElementById('completionRate').textContent = `${completionRate}%`;
    
    // Charts
    renderDailyChart(data);
    renderWeeklyChart(data);
    renderPieChart();
}

function getFilteredData(filter) {
    const today = new Date();
    let filtered = [];
    
    if (filter === 'today') {
        return [{ date: today.toDateString(), ...state.sessions.today }];
    }
    
    const days = filter === 'week' ? 7 : 30;
    const allData = [...state.sessions.history];
    
    if (state.sessions.today.pomodoros > 0) {
        allData.push({ date: today.toDateString(), ...state.sessions.today });
    }
    
    for (let i = 0; i < days; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toDateString();
        const dayData = allData.find(d => d.date === dateStr);
        
        filtered.unshift({
            date: dateStr,
            pomodoros: dayData?.pomodoros || 0,
            focusTime: dayData?.focusTime || 0,
            breaks: dayData?.breaks || 0
        });
    }
    
    return filtered;
}

function renderDailyChart(data) {
    const ctx = document.getElementById('dailyChart');
    
    if (charts.daily) charts.daily.destroy();
    
    charts.daily = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
            datasets: [{
                label: 'Focus Time (min)',
                data: data.map(d => d.focusTime),
                backgroundColor: 'rgba(99, 102, 241, 0.8)',
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderWeeklyChart(data) {
    const ctx = document.getElementById('weeklyChart');
    
    if (charts.weekly) charts.weekly.destroy();
    
    charts.weekly = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
            datasets: [{
                label: 'Pomodoros',
                data: data.map(d => d.pomodoros),
                borderColor: 'rgba(139, 92, 246, 1)',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderPieChart() {
    const ctx = document.getElementById('pieChart');
    
    if (charts.pie) charts.pie.destroy();
    
    const completed = state.tasks.filter(t => t.done).length;
    const pending = state.tasks.filter(t => !t.done).length;
    
    charts.pie = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Completed', 'Pending'],
            datasets: [{
                data: [completed, pending],
                backgroundColor: ['rgba(16, 185, 129, 0.8)', 'rgba(148, 163, 184, 0.3)'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

// ==================== SETTINGS ====================
function saveSettings() {
    state.settings.focusDuration = parseInt(document.getElementById('focusDuration').value);
    state.settings.shortBreakDuration = parseInt(document.getElementById('shortBreakDuration').value);
    state.settings.longBreakDuration = parseInt(document.getElementById('longBreakDuration').value);
    state.settings.autoStartBreaks = document.getElementById('autoStartBreaks').checked;
    state.settings.autoStartPomodoros = document.getElementById('autoStartPomodoros').checked;
    state.settings.soundEnabled = document.getElementById('soundEnabled').checked;
    
    if (!state.isRunning) {
        state.timeLeft = getDurationForMode(state.currentMode);
        updateDisplay();
    }
    
    saveToStorage();
    document.getElementById('settingsModal').classList.remove('active');
    showAchievement('⚙️ Settings Saved!');
}

// ==================== THEME ====================
function toggleTheme() {
    const current = document.body.getAttribute('data-theme');
    const newTheme = current === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', newTheme);
    document.getElementById('themeToggle').textContent = newTheme === 'light' ? '🌙' : '☀️';
    localStorage.setItem('theme', newTheme);
    
    // Redraw charts with new theme
    setTimeout(updateAnalytics, 100);
}

// Load theme
const savedTheme = localStorage.getItem('theme');
if (savedTheme) {
    document.body.setAttribute('data-theme', savedTheme);
    document.getElementById('themeToggle').textContent = savedTheme === 'light' ? '🌙' : '☀️';
}

// ==================== UTILITIES ====================
function rotateQuote() {
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    document.getElementById('quoteSection').textContent = `"${quote}"`;
}

function showAchievement(message) {
    const toast = document.getElementById('achievementToast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function triggerConfetti() {
    confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
    });
}

// ==================== GLOBAL FUNCTIONS ====================
window.toggleTaskDone = toggleTaskDone;
window.setActiveTask = setActiveTask;
window.deleteTask = deleteTask;