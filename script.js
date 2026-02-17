/* =============================================
   FOCUS — SMART PRODUCTIVITY DASHBOARD
   script.js — Full Application Logic
   =============================================  */

'use strict';

// ═══════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════
let tasks = [];
let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'manual'; // manual | az | priority
let editingId = null;
let dragSrcId = null;

// Timer state
let timerInterval = null;
let timerRunning = false;
let timerSeconds = 25 * 60;
let timerMode = 25;
let timerSessions = 0;

// Quote cycling
const QUOTES = [
  "The secret of getting ahead is getting started.",
  "Done is better than perfect.",
  "Focus on being productive instead of busy.",
  "Small steps every day.",
  "One task at a time.",
  "Your future self will thank you.",
  "Progress, not perfection.",
  "Deep work creates deep results.",
  "Clarity precedes mastery.",
  "Ship it, iterate, improve.",
];

let quoteIndex = Math.floor(Math.random() * QUOTES.length);

// ═══════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  initClock();
  initTheme();
  initCharCounter();
  renderTasks();
  updateStats();
  updateGreeting();
  updateQuote();
  restoreTimerSessions();

  // Keyboard shortcuts
  document.addEventListener('keydown', handleKeyboard);

  // Date input default = today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('task-due').setAttribute('max', '');

  // Show drag hint after a delay if tasks exist
  setTimeout(() => {
    if (tasks.length > 1) {
      document.getElementById('drag-hint').classList.add('visible');
    }
  }, 3000);

  // Weather chip shows/cycles quotes on click
  document.getElementById('weather-chip').addEventListener('click', () => {
    quoteIndex = (quoteIndex + 1) % QUOTES.length;
    updateQuote();
  });
});

// ═══════════════════════════════════════════
// STORAGE
// ═══════════════════════════════════════════
function loadFromStorage() {
  const stored = localStorage.getItem('focus-tasks');
  if (stored) {
    try { tasks = JSON.parse(stored); } catch { tasks = []; }
  } else {
    tasks = getDefaultTasks();
    saveTasks();
  }

  const sessions = localStorage.getItem('focus-sessions-today');
  const sessionsDate = localStorage.getItem('focus-sessions-date');
  const today = new Date().toDateString();
  if (sessionsDate === today && sessions) {
    timerSessions = parseInt(sessions) || 0;
  }
}

function saveTasks() {
  localStorage.setItem('focus-tasks', JSON.stringify(tasks));
}

function getDefaultTasks() {
  return [
    { id: uid(), text: 'Review project roadmap', completed: true,  priority: 'high',   category: 'work',     due: '', createdAt: Date.now() - 3600000 },
    { id: uid(), text: 'Plan weekly goals',       completed: false, priority: 'medium', category: 'personal', due: '', createdAt: Date.now() - 2400000 },
    { id: uid(), text: 'Read 20 pages',           completed: false, priority: 'low',    category: 'learning', due: '', createdAt: Date.now() - 1200000 },
  ];
}

// ═══════════════════════════════════════════
// CLOCK
// ═══════════════════════════════════════════
function initClock() {
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes();
  const s = now.getSeconds();
  const period = h >= 12 ? 'PM' : 'AM';

  h = h % 12 || 12;

  const timeStr = `${pad(h)}:${pad(m)}:${pad(s)}`;
  const timeEl = document.getElementById('clock-time');

  if (timeEl.textContent !== timeStr) {
    timeEl.textContent = timeStr;
    timeEl.classList.remove('tick');
    void timeEl.offsetWidth;
    timeEl.classList.add('tick');
  }

  document.getElementById('clock-period').textContent = period;

  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  });
  document.getElementById('clock-date').textContent = dateStr;
}

// ═══════════════════════════════════════════
// THEME
// ═══════════════════════════════════════════
function initTheme() {
  const saved = localStorage.getItem('focus-theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  document.getElementById('theme-btn').addEventListener('click', toggleTheme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('focus-theme', next);
}

// ═══════════════════════════════════════════
// GREETING & QUOTE
// ═══════════════════════════════════════════
function updateGreeting() {
  const h = new Date().getHours();
  let greeting = 'Good morning';
  if (h >= 12 && h < 17) greeting = 'Good afternoon';
  else if (h >= 17) greeting = 'Good evening';
  document.getElementById('greeting').textContent = greeting;

  // Update weather chip with day info
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const day = days[new Date().getDay()];
  document.getElementById('weather-label').textContent = day;
}

function updateQuote() {
  const el = document.getElementById('quote-text');
  el.style.opacity = '0';
  setTimeout(() => {
    el.textContent = '"' + QUOTES[quoteIndex] + '"';
    el.style.opacity = '1';
  }, 200);
}

// ═══════════════════════════════════════════
// TASK MANAGEMENT
// ═══════════════════════════════════════════
function handleAddTask(e) {
  e.preventDefault();
  const input = document.getElementById('task-input');
  const text = input.value.trim();

  if (!text) {
    shakeElement(input);
    return;
  }

  const priority = document.getElementById('task-priority').value;
  const category = document.getElementById('task-category').value;
  const due = document.getElementById('task-due').value;

  const task = {
    id: uid(),
    text,
    completed: false,
    priority,
    category,
    due,
    createdAt: Date.now()
  };

  tasks.unshift(task);
  saveTasks();
  renderTasks();
  updateStats();

  // Reset form
  input.value = '';
  document.getElementById('task-priority').value = 'none';
  document.getElementById('task-category').value = 'general';
  document.getElementById('task-due').value = '';
  updateCharCount('');

  input.focus();
  showToast('Task added', 'success', '✓');

  // Show drag hint
  if (tasks.length > 1) {
    document.getElementById('drag-hint').classList.add('visible');
  }
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  task.completed = !task.completed;
  saveTasks();
  renderTasks();
  updateStats();

  if (task.completed) {
    showToast('Task completed!', 'success', '🎉');
    const done = tasks.filter(t => t.completed).length;
    const total = tasks.length;
    if (done === total && total > 0) {
      setTimeout(() => launchConfetti(), 300);
      setTimeout(() => showToast('All tasks done! Amazing! ✨', 'success', '🏆'), 400);
    }
  }
}

function deleteTask(id) {
  const item = document.querySelector(`[data-task-id="${id}"]`);
  if (item) {
    item.classList.add('removing');
    setTimeout(() => {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      renderTasks();
      updateStats();
      showToast('Task deleted', 'info', '🗑');
    }, 280);
  }
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  editingId = id;
  document.getElementById('edit-input').value = task.text;
  document.getElementById('edit-priority').value = task.priority;
  document.getElementById('edit-category').value = task.category;
  document.getElementById('edit-due').value = task.due || '';

  document.getElementById('edit-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  setTimeout(() => document.getElementById('edit-input').focus(), 150);
}

function closeEditModal() {
  document.getElementById('edit-modal').classList.remove('open');
  document.body.style.overflow = '';
  editingId = null;
}

function saveEdit() {
  if (!editingId) return;
  const text = document.getElementById('edit-input').value.trim();
  if (!text) { shakeElement(document.getElementById('edit-input')); return; }

  const task = tasks.find(t => t.id === editingId);
  if (!task) return;

  task.text = text;
  task.priority = document.getElementById('edit-priority').value;
  task.category = document.getElementById('edit-category').value;
  task.due = document.getElementById('edit-due').value;

  saveTasks();
  renderTasks();
  updateStats();
  closeEditModal();
  showToast('Task updated', 'success', '✎');
}

function clearCompleted() {
  const count = tasks.filter(t => t.completed).length;
  if (count === 0) { showToast('No completed tasks to clear', 'info', 'ℹ'); return; }
  tasks = tasks.filter(t => !t.completed);
  saveTasks();
  renderTasks();
  updateStats();
  showToast(`Cleared ${count} completed task${count !== 1 ? 's' : ''}`, 'success', '✓');
}

// ═══════════════════════════════════════════
// FILTER & SEARCH
// ═══════════════════════════════════════════
function setFilter(filter, btn) {
  activeFilter = filter;
  document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderTasks();
}

function handleSearch(query) {
  searchQuery = query;
  const clearBtn = document.getElementById('search-clear');
  clearBtn.style.display = query ? 'block' : 'none';
  renderTasks();
}

function clearSearch() {
  document.getElementById('search-input').value = '';
  searchQuery = '';
  document.getElementById('search-clear').style.display = 'none';
  renderTasks();
}

function cycleSortMode() {
  const modes = ['manual', 'az', 'priority'];
  const idx = modes.indexOf(sortMode);
  sortMode = modes[(idx + 1) % modes.length];
  const labels = { manual: 'Manual order', az: 'Sorted A→Z', priority: 'By priority' };
  showToast(labels[sortMode], 'info', '⇅');
  renderTasks();
}

function getSortedFiltered() {
  let list = [...tasks];

  // Filter
  if (activeFilter === 'pending') list = list.filter(t => !t.completed);
  if (activeFilter === 'done')    list = list.filter(t => t.completed);

  // Search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(t => t.text.toLowerCase().includes(q) || t.category.includes(q));
  }

  // Sort
  if (sortMode === 'az') {
    list.sort((a, b) => a.text.localeCompare(b.text));
  } else if (sortMode === 'priority') {
    const pOrder = { high: 0, medium: 1, low: 2, none: 3 };
    list.sort((a, b) => (pOrder[a.priority] ?? 3) - (pOrder[b.priority] ?? 3));
  }

  return list;
}

// ═══════════════════════════════════════════
// RENDER
// ═══════════════════════════════════════════
function renderTasks() {
  const list = document.getElementById('task-list');
  const emptyState = document.getElementById('empty-state');
  const noResults = document.getElementById('no-results');
  const counter = document.getElementById('task-counter');

  const filtered = getSortedFiltered();

  // Counter
  const total = tasks.length;
  counter.textContent = `${total} task${total !== 1 ? 's' : ''}`;

  list.innerHTML = '';
  emptyState.style.display = 'none';
  noResults.style.display = 'none';

  if (tasks.length === 0) {
    emptyState.style.display = 'block';
    return;
  }

  if (filtered.length === 0) {
    noResults.style.display = 'block';
    return;
  }

  filtered.forEach((task, i) => {
    const li = createTaskElement(task, i);
    list.appendChild(li);
  });

  // Re-init drag and drop
  initDragDrop();
}

function createTaskElement(task, index) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.taskId = task.id;
  li.dataset.priority = task.priority;
  li.style.animationDelay = `${index * 0.04}s`;
  li.setAttribute('draggable', 'true');

  const dueBadge = getDueBadge(task.due);
  const catEmoji = getCatEmoji(task.category);

  li.innerHTML = `
    <span class="drag-handle" title="Drag to reorder">⠿</span>
    <div class="task-check" onclick="toggleTask('${task.id}')" role="button" aria-label="Toggle task" tabindex="0">
      <span class="task-check-icon">✓</span>
    </div>
    <div class="task-content">
      <div class="task-text">${escHtml(task.text)}</div>
      <div class="task-meta">
        <span class="task-badge badge-category">${catEmoji} ${capitalize(task.category)}</span>
        ${task.priority !== 'none' ? `<span class="task-badge" style="${priorityStyle(task.priority)}">${task.priority}</span>` : ''}
        ${dueBadge}
      </div>
    </div>
    <div class="task-actions">
      <button class="task-btn edit" onclick="openEditModal('${task.id}')" title="Edit">✎</button>
      <button class="task-btn del" onclick="deleteTask('${task.id}')" title="Delete">✕</button>
    </div>
  `;

  // Keyboard toggle
  const check = li.querySelector('.task-check');
  check.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTask(task.id); }
  });

  return li;
}

function getDueBadge(due) {
  if (!due) return '';
  const dueDate = new Date(due + 'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  const diff = Math.floor((dueDate - today) / 86400000);

  if (diff < 0) return `<span class="badge-due overdue">Overdue (${Math.abs(diff)}d ago)</span>`;
  if (diff === 0) return `<span class="badge-due overdue">Due today</span>`;
  if (diff === 1) return `<span class="badge-due">Due tomorrow</span>`;
  return `<span class="badge-due">Due ${dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>`;
}

function getCatEmoji(cat) {
  const map = { general: '📌', work: '💼', personal: '🏠', health: '❤️', learning: '📚' };
  return map[cat] || '📌';
}

function priorityStyle(p) {
  if (p === 'high')   return 'background:var(--red-bg);color:var(--red)';
  if (p === 'medium') return 'background:var(--yellow-bg);color:var(--yellow)';
  if (p === 'low')    return 'background:var(--green-bg);color:var(--green)';
  return '';
}

// ═══════════════════════════════════════════
// STATS
// ═══════════════════════════════════════════
function updateStats() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const pending = total - done;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  animateNum('stat-total', total);
  animateNum('stat-done', done);
  animateNum('stat-pending', pending);

  // Progress bar
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-pct').textContent = pct + '%';

  // Message
  const msgs = {
    0:   'Add tasks to get started',
    100: '🏆 Perfect score! All done!',
  };
  let msg = '';
  if (total === 0)   msg = msgs[0];
  else if (pct === 100) msg = msgs[100];
  else if (pct >= 75)   msg = '🔥 Almost there, keep going!';
  else if (pct >= 50)   msg = '💪 Halfway done, great work!';
  else if (pct >= 25)   msg = '🚀 Good start, keep the momentum!';
  else                  msg = '✍️ Let\'s get productive!';
  document.getElementById('progress-message').textContent = msg;

  // Donut
  const circumference = 2 * Math.PI * 30; // r=30 → 188.5
  const offset = circumference * (1 - pct / 100);
  const donutFill = document.getElementById('donut-fill');
  donutFill.setAttribute('stroke-dasharray', `${circumference * (pct / 100)} ${circumference}`);
  document.getElementById('donut-pct').textContent = pct + '%';
}

function animateNum(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  if (start === target) return;
  const duration = 500;
  const startTime = performance.now();

  function tick(now) {
    const p = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(start + (target - start) * eased);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ═══════════════════════════════════════════
// DRAG & DROP
// ═══════════════════════════════════════════
function initDragDrop() {
  const items = document.querySelectorAll('.task-item');

  items.forEach(item => {
    item.addEventListener('dragstart', onDragStart);
    item.addEventListener('dragend', onDragEnd);
    item.addEventListener('dragover', onDragOver);
    item.addEventListener('dragleave', onDragLeave);
    item.addEventListener('drop', onDrop);
  });
}

function onDragStart(e) {
  dragSrcId = this.dataset.taskId;
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragSrcId);
}

function onDragEnd(e) {
  this.classList.remove('dragging');
  document.querySelectorAll('.task-item').forEach(i => i.classList.remove('drag-over'));
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  this.classList.add('drag-over');
}

function onDragLeave(e) {
  this.classList.remove('drag-over');
}

function onDrop(e) {
  e.preventDefault();
  this.classList.remove('drag-over');
  const targetId = this.dataset.taskId;
  if (!dragSrcId || dragSrcId === targetId) return;

  const srcIdx = tasks.findIndex(t => t.id === dragSrcId);
  const tgtIdx = tasks.findIndex(t => t.id === targetId);
  if (srcIdx === -1 || tgtIdx === -1) return;

  const [moved] = tasks.splice(srcIdx, 1);
  tasks.splice(tgtIdx, 0, moved);
  saveTasks();
  renderTasks();
}

// ═══════════════════════════════════════════
// FOCUS TIMER
// ═══════════════════════════════════════════
function timerStart() {
  if (timerRunning) {
    // Pause
    clearInterval(timerInterval);
    timerRunning = false;
    document.getElementById('timer-start').textContent = '▶ Resume';
    document.getElementById('timer-start').classList.remove('pause');
    document.getElementById('timer-display').classList.remove('running');
  } else {
    // Start / Resume
    timerRunning = true;
    document.getElementById('timer-start').textContent = '⏸ Pause';
    document.getElementById('timer-start').classList.add('pause');
    document.getElementById('timer-display').classList.add('running');

    timerInterval = setInterval(() => {
      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerRunning = false;
        timerSessions++;
        localStorage.setItem('focus-sessions-today', timerSessions);
        localStorage.setItem('focus-sessions-date', new Date().toDateString());
        updateSessionDots();
        document.getElementById('timer-display').classList.remove('running');
        document.getElementById('timer-start').textContent = '▶ Start';
        document.getElementById('timer-start').classList.remove('pause');
        showToast(`Session complete! 🎯 (${timerSessions} today)`, 'success', '⏱');
        playBeep();
        return;
      }
      timerSeconds--;
      updateTimerDisplay();
    }, 1000);
  }
}

function timerReset() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = timerMode * 60;
  updateTimerDisplay();
  document.getElementById('timer-start').textContent = '▶ Start';
  document.getElementById('timer-start').classList.remove('pause');
  document.getElementById('timer-display').classList.remove('running');
}

function updateTimerDisplay() {
  const m = Math.floor(timerSeconds / 60);
  const s = timerSeconds % 60;
  document.getElementById('timer-display').textContent = `${pad(m)}:${pad(s)}`;
}

function setTimerMode(mins, btn) {
  if (timerRunning) timerReset();
  timerMode = mins;
  timerSeconds = mins * 60;
  updateTimerDisplay();

  document.querySelectorAll('.timer-mode').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function restoreTimerSessions() {
  const sessionsDate = localStorage.getItem('focus-sessions-date');
  const today = new Date().toDateString();
  if (sessionsDate === today) {
    timerSessions = parseInt(localStorage.getItem('focus-sessions-today')) || 0;
  }
  updateSessionDots();
}

function updateSessionDots() {
  const dotsEl = document.getElementById('sessions-dots');
  const countEl = document.getElementById('sessions-count');
  countEl.textContent = timerSessions;

  dotsEl.innerHTML = '';
  const show = Math.min(timerSessions, 8);
  for (let i = 0; i < show; i++) {
    const dot = document.createElement('div');
    dot.className = 'session-dot';
    dot.style.animationDelay = `${i * 0.06}s`;
    dotsEl.appendChild(dot);
  }
}

// Timer mode buttons
document.querySelectorAll('.timer-mode').forEach(btn => {
  btn.addEventListener('click', function() {
    setTimerMode(parseInt(this.dataset.mins), this);
  });
});

// Simple beep using Web Audio API
function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.0);
  } catch(e) {}
}

// ═══════════════════════════════════════════
// CHAR COUNTER
// ═══════════════════════════════════════════
function initCharCounter() {
  const input = document.getElementById('task-input');
  input.addEventListener('input', () => updateCharCount(input.value));
}

function updateCharCount(val) {
  const counter = document.getElementById('char-count');
  const len = val.length;
  counter.textContent = `${len}/120`;
  counter.style.color = len > 100 ? 'var(--red)' : len > 80 ? 'var(--yellow)' : '';
}

// ═══════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════
function showToast(msg, type = 'info', icon = 'ℹ') {
  const zone = document.getElementById('toast-zone');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${escHtml(msg)}</span>`;
  zone.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 320);
  }, 2800);
}

// ═══════════════════════════════════════════
// CONFETTI
// ═══════════════════════════════════════════
function launchConfetti() {
  const canvas = document.getElementById('confetti-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#d4622a', '#2a7a4f', '#2a5fa8', '#a87c2a', '#c026d3', '#f97316'];
  const particles = Array.from({ length: 100 }, () => ({
    x: Math.random() * canvas.width,
    y: -10,
    r: Math.random() * 8 + 3,
    d: Math.random() * 60 + 20,
    color: colors[Math.floor(Math.random() * colors.length)],
    tilt: Math.random() * 10 - 5,
    tiltAngle: 0,
    tiltSpeed: Math.random() * 0.1 + 0.05,
    speed: Math.random() * 3 + 2,
    shape: Math.random() > 0.5 ? 'rect' : 'circle',
  }));

  let frame = 0;
  const maxFrames = 180;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.tiltAngle += p.tiltSpeed;
      p.y += p.speed;
      p.x += Math.sin(p.tiltAngle) * 2;
      p.tilt = Math.sin(p.tiltAngle) * 12;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.tilt * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - frame / maxFrames);

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      }
      ctx.restore();
    });

    frame++;
    if (frame < maxFrames) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(draw);
}

// ═══════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════
function handleKeyboard(e) {
  // Escape — close modal
  if (e.key === 'Escape') {
    closeEditModal();
    return;
  }

  // T — toggle theme (when not in input)
  if (e.key === 't' || e.key === 'T') {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    toggleTheme();
    return;
  }

  // Ctrl/Cmd + Enter — submit edit modal if open
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (document.getElementById('edit-modal').classList.contains('open')) {
      saveEdit();
    }
    return;
  }

  // / — focus search
  if (e.key === '/') {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    e.preventDefault();
    document.getElementById('search-input').focus();
  }
}

// ═══════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════
function uid() {
  return 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function shakeElement(el) {
  el.style.animation = 'none';
  el.style.borderColor = 'var(--red)';
  el.style.boxShadow = '0 0 0 3px rgba(179,48,48,0.15)';
  el.style.animation = 'shake 0.4s ease';
  setTimeout(() => {
    el.style.borderColor = '';
    el.style.boxShadow = '';
    el.style.animation = '';
  }, 500);
}

// Inject shake keyframes
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
@keyframes shake {
  0%,100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}`;
document.head.appendChild(shakeStyle);

// Resize confetti canvas
window.addEventListener('resize', () => {
  const canvas = document.getElementById('confetti-canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});
