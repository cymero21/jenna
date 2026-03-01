/* ════════════════════════════════════════
   JENNA'S SECRET GARDEN — app.js
   ════════════════════════════════════════ */

/* ── CUSTOM CURSOR ── */
const cursorDot  = document.getElementById('cursor');
const cursorRing = document.getElementById('cursorRing');

document.addEventListener('mousemove', (e) => {
  cursorDot.style.left = e.clientX + 'px';
  cursorDot.style.top  = e.clientY + 'px';
  // ring follows with a slight delay
  setTimeout(() => {
    cursorRing.style.left = e.clientX + 'px';
    cursorRing.style.top  = e.clientY + 'px';
  }, 70);
});


/* ── STATE ──
   All poems are saved to localStorage under the key 'jenna_entries'
   as a JSON array of entry objects:
   { id, title, body, tag, mood, updated }
*/
let entries    = JSON.parse(localStorage.getItem('jenna_entries') || '[]');
let currentId  = null;      // which poem is open
let saveTimer  = null;      // debounce timer for auto-save


/* ── WELCOME MODAL ── */
document.getElementById('enterBtn').addEventListener('click', closeModal);

function closeModal() {
  const modal = document.getElementById('welcomeModal');
  modal.style.transition = 'opacity 0.5s ease';
  modal.style.opacity = '0';
  setTimeout(() => modal.style.display = 'none', 500);
}


/* ── NEW POEM BUTTON ──
   Both the sidebar button and the big "Start Writing" CTA call newEntry()
*/
document.getElementById('newPoemBtn').addEventListener('click', newEntry);
document.getElementById('startWritingBtn').addEventListener('click', newEntry);

function newEntry() {
  const id = 'entry_' + Date.now();
  const entry = {
    id,
    title:   '',
    body:    '',
    tag:     'romance',
    mood:    '',
    updated: Date.now()
  };
  entries.unshift(entry);
  persistAll();
  openEntry(id);
  // auto-focus the title so she can start typing immediately
  setTimeout(() => document.getElementById('poemTitle').focus(), 50);
}


/* ── OPEN ENTRY ── */
function openEntry(id) {
  currentId = id;
  const entry = entries.find(e => e.id === id);
  if (!entry) return;

  // swap panels
  document.getElementById('emptyState').style.display  = 'none';
  const panel = document.getElementById('writingPanel');
  panel.classList.remove('hidden');
  panel.style.display = 'flex';

  // populate fields
  document.getElementById('poemTitle').value = entry.title || '';
  document.getElementById('poemBody').value  = entry.body  || '';
  document.getElementById('tagSelect').value = entry.tag   || 'romance';

  // mood pills
  document.querySelectorAll('.mood-pill').forEach(pill => {
    pill.classList.toggle('active',
      pill.dataset.mood === (entry.mood || '')
    );
  });

  updateWordCount();
  renderSidebar();

  // close sidebar on mobile after selecting
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}


/* ── SIDEBAR RENDER ── */
function renderSidebar() {
  const list = document.getElementById('entriesList');

  if (entries.length === 0) {
    list.innerHTML = `
      <div style="
        padding: 1.5rem 1.8rem;
        color: rgba(240,213,204,0.3);
        font-family: 'Caveat', cursive;
        font-size: 0.9rem;
        font-style: italic;
      ">Your poems will appear here...</div>
    `;
    return;
  }

  list.innerHTML = entries.map(e => `
    <div
      class="entry-item ${e.id === currentId ? 'active' : ''}"
      data-id="${e.id}"
    >
      <div class="entry-title">${escapeHTML(e.title) || 'Untitled'}</div>
      <div class="entry-meta">${formatDate(e.updated)}</div>
      <span class="entry-tag tag-${e.tag}">${e.tag}</span>
      <button class="delete-btn" data-id="${e.id}" title="Delete poem">✕</button>
    </div>
  `).join('');

  // attach click events to items
  list.querySelectorAll('.entry-item').forEach(item => {
    item.addEventListener('click', () => openEntry(item.dataset.id));
  });

  // attach delete events
  list.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteEntry(btn.dataset.id);
    });
  });
}


/* ── DELETE ENTRY ── */
function deleteEntry(id) {
  entries = entries.filter(e => e.id !== id);
  persistAll();

  if (currentId === id) {
    currentId = null;
    document.getElementById('writingPanel').classList.add('hidden');
    document.getElementById('writingPanel').style.display = 'none';
    document.getElementById('emptyState').style.display = 'flex';
  }

  renderSidebar();
}


/* ── TITLE INPUT ── */
document.getElementById('poemTitle').addEventListener('input', () => {
  const entry = getCurrent();
  if (!entry) return;
  entry.title   = document.getElementById('poemTitle').value;
  entry.updated = Date.now();
  scheduleAutoSave();
  renderSidebar();
});


/* ── BODY TEXTAREA ── */
document.getElementById('poemBody').addEventListener('input', () => {
  const entry = getCurrent();
  if (!entry) return;
  entry.body    = document.getElementById('poemBody').value;
  entry.updated = Date.now();
  updateWordCount();
  scheduleAutoSave();
});


/* ── TAG SELECT ── */
document.getElementById('tagSelect').addEventListener('change', () => {
  const entry = getCurrent();
  if (!entry) return;
  entry.tag     = document.getElementById('tagSelect').value;
  entry.updated = Date.now();
  renderSidebar();
  scheduleAutoSave();
});


/* ── MOOD PILLS ── */
document.querySelectorAll('.mood-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.mood-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    const entry = getCurrent();
    if (!entry) return;
    entry.mood = pill.dataset.mood;
    scheduleAutoSave();
  });
});


/* ── SAVE BUTTON ── */
document.getElementById('saveBtn').addEventListener('click', () => {
  persistAll();
  const btn = document.getElementById('saveBtn');
  btn.textContent = 'Saved ✓';
  btn.classList.add('saved');
  setTimeout(() => {
    btn.textContent = 'Save';
    btn.classList.remove('saved');
  }, 2000);
});


/* ── FOCUS MODE ── */
document.getElementById('focusToggleBtn').addEventListener('click', () => {
  document.body.classList.toggle('focus-mode');
  const btn = document.getElementById('focusToggleBtn');
  btn.textContent = document.body.classList.contains('focus-mode')
    ? 'Exit Focus'
    : 'Focus Mode';
});


/* ── MOBILE SIDEBAR TOGGLE ── */
document.getElementById('mobileToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});


/* ── HELPERS ── */

function getCurrent() {
  return entries.find(e => e.id === currentId) || null;
}

function updateWordCount() {
  const text  = document.getElementById('poemBody').value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  document.getElementById('charCount').textContent =
    words + (words === 1 ? ' word' : ' words');
}

function scheduleAutoSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persistAll, 1500);
}

function persistAll() {
  localStorage.setItem('jenna_entries', JSON.stringify(entries));
}

function formatDate(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}


/* ── INIT ── */
renderSidebar();
