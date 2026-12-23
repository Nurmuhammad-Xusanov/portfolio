import { PROFILE, ARCH_ASCII, GITHUB_USERNAME } from './data.js';
import { getInitialGitHubState, syncGitHubLive } from './github.js';
import { startTelemetry, stopTelemetry } from './telemetry.js';
import { audioEngine } from './audio.js';
import { startCava, stopCava } from './cava.js';

/* ==========================================================================
   Application State
   ========================================================================== */
const initialGH = getInitialGitHubState();

const state = {
  workspace: 'bio',          // 'bio' | 'projects' | 'contact'
  bioTab: 'README.md',       // 'README.md' | 'projects.json' | 'contact.sh'
  activePane: 'left',        // 'left' | 'right'
  mobilePane: 'left',        // 'left' | 'right'
  cursorLine: 8,             // 0-indexed current Neovim line
  theme: localStorage.getItem('nismo_theme') || 'vantablack',
  cmdMode: false,
  gPressedAt: 0,

  // GitHub live data
  ghUser: initialGH.user,
  repos: initialGH.repos,
  ghLive: initialGH.isLive,

  // Projects workspace
  projectFilter: 'all',
  projectQuery: '',
  selectedProject: initialGH.repos[0]?.name || 'steerduino',

  // Interactive terminal history & log
  termHistory: [],
  termHistoryIdx: -1,
  termEntries: [],
  showInitialTerm: true
};

/* ==========================================================================
   DOM References
   ========================================================================== */
const dom = {
  waybarCrumb: document.getElementById('waybar-crumb'),
  ghRepoPill: document.getElementById('gh-repo-pill'),
  ghSyncStatus: document.getElementById('gh-sync-status'),
  uzClock: document.getElementById('uz-clock'),
  paneLeft: document.getElementById('pane-left'),
  paneRight: document.getElementById('pane-right'),
  leftTabs: document.getElementById('left-tabs'),
  leftBody: document.getElementById('left-body'),
  rightTabs: document.getElementById('right-tabs'),
  rightBody: document.getElementById('right-body'),
  vimMode: document.getElementById('vim-mode'),
  statusBranch: document.getElementById('status-branch'),
  statusFile: document.getElementById('status-file'),
  statusFt: document.getElementById('status-ft'),
  statusPos: document.getElementById('status-pos'),
  cmdHints: document.getElementById('cmd-hints'),
  cmdForm: document.getElementById('cmd-form'),
  cmdInput: document.getElementById('cmd-input'),
  cmdMsg: document.getElementById('cmd-msg'),
  splitHandle: document.getElementById('split-handle'),
  tilingStage: document.getElementById('tiling-stage'),
  themeToggle: document.getElementById('theme-toggle'),
  helpBtn: document.getElementById('help-btn'),
  helpModal: document.getElementById('help-modal'),
  helpClose: document.getElementById('help-close'),
  archBtn: document.getElementById('arch-btn'),
  toast: document.getElementById('toast'),
  mobileLeftLabel: document.getElementById('mobile-left-label'),
  mobileRightLabel: document.getElementById('mobile-right-label'),
  waybarMedia: document.getElementById('waybar-media'),
  waybarPlay: document.getElementById('waybar-play'),
  waybarTrack: document.getElementById('waybar-track'),
  waybarNext: document.getElementById('waybar-next'),
  cavaPane: document.getElementById('cava-pane'),
  cavaDot: document.getElementById('cava-dot'),
  cavaPrev: document.getElementById('cava-prev'),
  cavaPlay: document.getElementById('cava-play'),
  cavaNext: document.getElementById('cava-next'),
  cavaHide: document.getElementById('cava-hide'),
  cavaCanvas: document.getElementById('cava-canvas')
};

/* ==========================================================================
   Utilities
   ========================================================================== */
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(url, allowMailto = false) {
  const raw = String(url ?? '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (allowMailto && /^mailto:/i.test(raw)) return raw;
  return '#';
}

let toastTimer = null;
function showToast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toast.classList.add('hidden'), 1800);
}

let cmdMsgTimer = null;
function showCmdMessage(msg, isError = false) {
  dom.cmdHints.classList.add('hidden');
  dom.cmdForm.classList.add('hidden');
  dom.cmdMsg.textContent = msg;
  dom.cmdMsg.classList.toggle('error', isError);
  dom.cmdMsg.classList.remove('hidden');
  clearTimeout(cmdMsgTimer);
  cmdMsgTimer = setTimeout(() => {
    dom.cmdMsg.classList.add('hidden');
    if (!state.cmdMode) dom.cmdHints.classList.remove('hidden');
  }, 3200);
}

async function copyText(text, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label}: ${text}`);
  } catch {
    showToast(text);
  }
}

function setTheme(theme) {
  state.theme = theme === 'white' ? 'white' : 'vantablack';
  document.documentElement.setAttribute('data-theme', state.theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', state.theme === 'white' ? '#ffffff' : '#000000');
  try {
    localStorage.setItem('nismo_theme', state.theme);
  } catch {
    // ignore
  }
}

function toggleTheme() {
  const next = state.theme === 'vantablack' ? 'white' : 'vantablack';
  setTheme(next);
  showToast(`theme -> ${next}`);
}

function updateClock() {
  try {
    const now = new Date();
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tashkent',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(now);
    dom.uzClock.textContent = `UZT ${time}`;
  } catch {
    dom.uzClock.textContent = 'Syrdarya, UZ';
  }
}

function setActivePane(pane) {
  state.activePane = pane;
  dom.paneLeft.classList.toggle('active-window', pane === 'left');
  dom.paneRight.classList.toggle('active-window', pane === 'right');
  updateVimModePill();
}

function setMobilePane(pane) {
  state.mobilePane = pane;
  dom.paneLeft.classList.toggle('mobile-hidden', pane !== 'left');
  dom.paneRight.classList.toggle('mobile-hidden', pane !== 'right');
  document.querySelectorAll('.mobile-pane-btn').forEach(btn => {
    const active = btn.dataset.pane === pane;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function updateVimModePill() {
  dom.vimMode.classList.remove('cmd-mode', 'insert-mode');
  if (state.cmdMode) {
    dom.vimMode.textContent = 'COMMAND';
    dom.vimMode.classList.add('cmd-mode');
  } else if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    dom.vimMode.textContent = 'INSERT';
    dom.vimMode.classList.add('insert-mode');
  } else {
    dom.vimMode.textContent = 'NORMAL';
  }
}

function updateGitHubIndicators() {
  const count = state.ghUser?.public_repos ?? state.repos.length;
  dom.ghRepoPill.textContent = `${count} repos`;
  const dot = dom.ghSyncStatus.querySelector('.sync-dot');
  if (dot) dot.classList.toggle('live', state.ghLive);
}

/* ==========================================================================
   Buffer Line Generators (Bio & Contact Neovim Views)
   ========================================================================== */
function getReadmeLines() {
  const featured = state.repos.filter(r => r.featured).slice(0, 6);
  const lines = [
    { html: `<span class="md-h1"># ${esc(PROFILE.name)}</span>` },
    { html: '' },
    { html: `<span class="md-key">${esc(PROFILE.role)}</span>` },
    { html: `<span class="md-dim">~ ${esc(PROFILE.location)} • </span><a class="md-link" href="${PROFILE.githubUrl}" target="_blank" rel="noopener">github.com/${GITHUB_USERNAME}</a>` },
    { html: '' },
    { html: `<span class="md-h2">## Core Focus</span>` },
    { html: `<span class="md-bullet">- </span>Low-level systems programming (C, C++, Lua, Python)` },
    { html: `<span class="md-bullet">- </span>Embedded firmware (STM32, ESP32, AVR, nRF24L01, CAN/UDS)` },
    { html: `<span class="md-bullet">- </span>Linux &amp; Wayland internals (Arch, Hyprland, GTK3, hp_wmi)` },
    { html: `<span class="md-bullet">- </span>Full-stack engineering (TypeScript, Next.js, Laravel 12, PostgreSQL)` },
    { html: '' },
    { html: `<span class="md-h2">## Selected Work</span> <span class="md-muted">(click or press Enter to inspect)</span>` },
    ...featured.map(repo => ({
      action: () => openProjectInWorkspace(repo.name),
      html: `<span class="md-work-row"><span class="md-bullet">-</span><span class="md-work-name" title="${esc(repo.name)}">${esc(repo.name)}</span><span class="md-work-desc">${esc(repo.description)}</span></span>`
    })),
    { html: '' },
    { html: `<span class="md-h2">## Honors &amp; Achievements</span>` },
    ...PROFILE.achievements.map(item => ({
      html: `<span class="md-bullet">- </span><span class="md-dim">${esc(item)}</span>`
    })),
    { html: '' },
    {
      action: () => switchWorkspace('projects'),
      html: `<span class="md-muted">~ </span><span class="md-link">Browse all ${state.ghUser?.public_repos ?? state.repos.length} repositories in [2: projects] →</span>`
    }
  ];
  return lines;
}

function getProjectsJsonLines() {
  const top = state.repos.slice(0, 12);
  const lines = [
    { html: `<span class="md-muted">{</span>` },
    { html: `  <span class="md-key">"github"</span>: <span class="md-dim">"${GITHUB_USERNAME}"</span>,` },
    { html: `  <span class="md-key">"public_repos"</span>: <span class="md-h2">${state.ghUser?.public_repos ?? state.repos.length}</span>,` },
    { html: `  <span class="md-key">"sync"</span>: <span class="md-dim">"${state.ghLive ? 'live-api' : 'cached-snapshot'}"</span>,` },
    { html: `  <span class="md-key">"repositories"</span>: [` }
  ];

  top.forEach((r, idx) => {
    const comma = idx < top.length - 1 ? ',' : '';
    lines.push({
      action: () => openProjectInWorkspace(r.name),
      html: `    { <span class="md-key">"name"</span>: <span class="md-link">"${esc(r.name)}"</span>, <span class="md-key">"lang"</span>: <span class="md-dim">"${esc(r.language)}"</span>, <span class="md-key">"pushed"</span>: <span class="md-muted">"${esc(r.pushed)}"</span> }${comma}`
    });
  });

  lines.push({ html: `  ]` });
  lines.push({ html: `<span class="md-muted">}</span>` });
  return lines;
}

function getContactShLines() {
  return [
    { html: `<span class="md-muted">#!/usr/bin/env bash</span>` },
    { html: `<span class="md-muted"># Direct contact endpoints — click any line to copy or open</span>` },
    { html: '' },
    { html: `<span class="md-key">NAME</span>=<span class="md-dim">"${esc(PROFILE.name)}"</span>` },
    { html: `<span class="md-key">LOCATION</span>=<span class="md-dim">"${esc(PROFILE.location)}"</span>` },
    { html: `<span class="md-key">STATUS</span>=<span class="md-dim">"${esc(PROFILE.status)}"</span>` },
    { html: '' },
    ...PROFILE.contacts.map(c => ({
      action: () => copyText(c.copy, c.key),
      html: `<span class="md-key">${esc(c.key.toUpperCase().padEnd(9, ' '))}</span>=<a class="md-link" href="${esc(safeUrl(c.href, true))}" target="_blank" rel="noopener noreferrer">"${esc(c.label)}"</a>  <span class="md-muted"># click line to copy</span>`
    })),
    { html: '' },
    { html: `<span class="md-muted">echo "Open for Fall 2027 CS/CE admissions, research &amp; engineering collabs."</span>` }
  ];
}

function getCurrentBufferLines() {
  if (state.workspace === 'contact') return getContactShLines();
  if (state.bioTab === 'projects.json') return getProjectsJsonLines();
  if (state.bioTab === 'contact.sh') return getContactShLines();
  return getReadmeLines();
}

/* ==========================================================================
   Render Neovim Buffer with True Relative Line Numbers
   ========================================================================== */
function renderNvimBuffer() {
  const lines = getCurrentBufferLines();
  if (state.cursorLine >= lines.length) state.cursorLine = Math.max(0, lines.length - 1);
  if (state.cursorLine < 0) state.cursorLine = 0;

  const container = document.createElement('div');
  container.className = 'nvim-buffer ws-fade';

  lines.forEach((line, idx) => {
    const isCur = idx === state.cursorLine;
    const relNum = isCur ? idx + 1 : Math.abs(idx - state.cursorLine);

    const row = document.createElement('div');
    row.className = `nvim-line${isCur ? ' cursor-line' : ''}`;
    row.dataset.line = String(idx);
    row.innerHTML = `<span class="line-num">${relNum}</span><span class="line-text">${line.html || '&nbsp;'}</span>`;

    row.addEventListener('click', (e) => {
      setActivePane('left');
      moveCursor(idx);
      if (e.target.closest('a')) return;
      if (line.action) line.action();
    });

    container.appendChild(row);
  });

  dom.leftBody.innerHTML = '';
  dom.leftBody.appendChild(container);
  dom.statusPos.textContent = `${state.cursorLine + 1}:1`;
}

function moveCursor(targetIdx) {
  const rows = dom.leftBody.querySelectorAll('.nvim-line');
  if (!rows.length) return;
  const clamped = Math.max(0, Math.min(rows.length - 1, targetIdx));
  state.cursorLine = clamped;

  rows.forEach((row, idx) => {
    const isCur = idx === clamped;
    row.classList.toggle('cursor-line', isCur);
    const numEl = row.querySelector('.line-num');
    if (numEl) numEl.textContent = String(isCur ? idx + 1 : Math.abs(idx - clamped));
  });

  dom.statusPos.textContent = `${clamped + 1}:1`;
  rows[clamped].scrollIntoView({ block: 'nearest' });
}

/* ==========================================================================
   Render Interactive Zsh Terminal (Right Pane in Bio Workspace)
   ========================================================================== */
function renderFastfetchHTML() {
  const repoCount = state.ghUser?.public_repos ?? state.repos.length;
  const totalStars = state.repos.reduce((sum, r) => sum + (r.stars || 0), 0);
  const latestPush = state.repos[0]?.pushed || '2026-12';

  const specs = [
    ['Developer', PROFILE.name],
    ['Role', PROFILE.role],
    ['Age', PROFILE.age],
    ['Location', PROFILE.location],
    ['GitHub', `<strong>${repoCount} public repos</strong> (${totalStars}★ • pushed ${latestPush})`],
    ['English', PROFILE.english],
    ['Stack', PROFILE.stack],
    ['Hardware', PROFILE.hardware],
    ['Env', PROFILE.env],
    ['Status', PROFILE.status]
  ];

  const rowsHtml = specs
    .map(([k, v]) => `<div class="ff-row"><span class="ff-key">${esc(k)}</span><span class="ff-colon">:</span><span class="ff-val">${v}</span></div>`)
    .join('');

  return `
    <div class="term-cmd-line">
      <span class="term-prompt">~ &gt;</span>
      <span class="term-cmd-text">fastfetch --user nurmuhammad</span>
    </div>
    <div class="fastfetch-grid">
      <pre class="arch-ascii">${esc(ARCH_ASCII)}</pre>
      <div class="ff-specs">
        ${rowsHtml}
        <div class="ff-palette" aria-hidden="true">
          <span class="ff-swatch" style="background:#000"></span>
          <span class="ff-swatch" style="background:#333"></span>
          <span class="ff-swatch" style="background:#666"></span>
          <span class="ff-swatch" style="background:#999"></span>
          <span class="ff-swatch" style="background:#ccc"></span>
          <span class="ff-swatch" style="background:#fff"></span>
          <span class="ff-swatch" style="background:#1793d1"></span>
        </div>
      </div>
    </div>`;
}

function renderContactCatHTML() {
  const items = PROFILE.contacts.slice(0, 4);
  return `
    <div class="term-cmd-line">
      <span class="term-prompt">~ &gt;</span>
      <span class="term-cmd-text">cat contact.sh</span>
    </div>
    <div class="contact-cat">
      ${items.map(c => `
        <div class="contact-cat-row">
          <span class="contact-cat-key">${esc(c.key)}</span>
          <a class="contact-cat-val" href="${esc(safeUrl(c.href, true))}" target="_blank" rel="noopener noreferrer">${esc(c.label)}</a>
          <button class="copy-mini" data-copy="${esc(c.copy)}" data-label="${esc(c.key)}">copy</button>
        </div>`).join('')}
    </div>`;
}

function runShellCommand(raw) {
  const input = raw.trim();
  if (!input) return;

  state.termHistory.unshift(input);
  state.termHistoryIdx = -1;

  const [cmd, ...args] = input.split(/\s+/);
  const argStr = args.join(' ');
  const lower = cmd.toLowerCase();

  if (lower === 'clear' || lower === 'cls') {
    state.showInitialTerm = false;
    state.termEntries = [];
    renderBioTerminal();
    return;
  }

  let output = '';
  switch (lower) {
    case 'help':
      output = [
        '<strong>Available commands:</strong>',
        '  fastfetch       display live Arch & GitHub system summary',
        '  ls [projects]   list top repositories',
        '  open &lt;repo&gt;     inspect repository in [2: projects]',
        '  cat contact.sh  print direct contact endpoints',
        '  stats           live GitHub repository & language breakdown',
        '  play / pause    toggle ambient synth music + cava visualizer',
        '  next / cava     next track or toggle cava pane',
        '  theme           toggle Vantablack (#000) / White (#fff)',
        '  whoami / uname  system identity',
        '  clear           clear terminal output'
      ].join('\n');
      break;
    case 'fastfetch':
    case 'neofetch':
      state.showInitialTerm = false;
      state.termEntries = state.termEntries.filter(e => !e.isFastfetch);
      state.termEntries.push({ cmd: input, html: renderFastfetchHTML(), rawHtml: true, isFastfetch: true });
      renderBioTerminal();
      return;
    case 'whoami':
      output = `${PROFILE.handle} — ${PROFILE.name} (${PROFILE.role})`;
      break;
    case 'uname':
      output = 'Linux arch-omarchy 6.12.x-arch1-1 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux';
      break;
    case 'date':
      output = new Date().toString();
      break;
    case 'theme':
      toggleTheme();
      output = `Switched display palette -> ${state.theme}`;
      break;
    case 'play':
    case 'music':
      audioEngine.start();
      output = `Playing ${audioEngine.getState().track.name} (cava active)`;
      break;
    case 'pause':
    case 'stop':
      audioEngine.pause();
      output = 'Audio paused';
      break;
    case 'next':
      audioEngine.nextTrack();
      output = `Track -> ${audioEngine.getState().track.name}`;
      break;
    case 'cava':
      toggleCavaPane();
      output = `cava visualizer -> ${dom.cavaPane.classList.contains('hidden') ? 'hidden' : 'visible'}`;
      break;
    case 'ls': {
      const list = state.repos.slice(0, 14).map(r => `${r.name.padEnd(28, ' ')} [${r.language}]`).join('\n');
      output = `<strong>~/github/${GITHUB_USERNAME}/</strong>\n${list}`;
      break;
    }
    case 'cat':
      if (argStr.includes('contact')) {
        state.termEntries.push({ cmd: input, html: renderContactCatHTML(), rawHtml: true });
        renderBioTerminal();
        return;
      }
      if (argStr.includes('bio') || argStr.includes('readme')) {
        output = `${PROFILE.name} — ${PROFILE.role}\n${PROFILE.location} | ${PROFILE.english}\nStack: ${PROFILE.stack}\nHardware: ${PROFILE.hardware}`;
      } else {
        output = `cat: ${esc(argStr || '<file>')}: try "cat contact.sh" or "cat README.md"`;
      }
      break;
    case 'stats': {
      const counts = {};
      state.repos.forEach(r => {
        const l = r.language || 'Other';
        counts[l] = (counts[l] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const bars = sorted.map(([lang, n]) => {
        const bar = '█'.repeat(Math.min(18, n * 2));
        return `  ${lang.padEnd(12, ' ')} ${bar.padEnd(18, '░')} ${n}`;
      }).join('\n');
      output = `<strong>GitHub Live Analytics (${state.ghUser?.public_repos ?? state.repos.length} public repos):</strong>\n${bars}`;
      break;
    }
    case 'open': {
      if (!argStr) {
        output = 'usage: open <repo-name>  (e.g. open steerduino)';
      } else {
        const match = state.repos.find(r => r.name.toLowerCase().includes(argStr.toLowerCase()));
        if (match) {
          openProjectInWorkspace(match.name);
          return;
        }
        output = `open: repository "${esc(argStr)}" not found. Try "ls".`;
      }
      break;
    }
    case 'projects':
      switchWorkspace('projects');
      return;
    case 'contact':
      switchWorkspace('contact');
      return;
    default:
      output = `zsh: command not found: ${esc(cmd)} (type "help" for commands)`;
  }

  state.termEntries.push({ cmd: input, html: output });
  renderBioTerminal();
}

function renderBioTerminal() {
  const wrap = document.createElement('div');
  wrap.className = 'terminal-wrap ws-fade';

  let html = '';
  if (state.showInitialTerm) {
    html += renderFastfetchHTML();
    html += renderContactCatHTML();
  }

  state.termEntries.forEach(entry => {
    if (entry.rawHtml) {
      html += entry.html;
    } else {
      html += `
        <div>
          <div class="term-cmd-line">
            <span class="term-prompt">~ &gt;</span>
            <span class="term-cmd-text">${esc(entry.cmd)}</span>
          </div>
          <div class="term-output-block">${entry.html}</div>
        </div>`;
    }
  });

  html += `
    <form class="term-input-row" id="term-form" autocomplete="off">
      <span class="term-prompt">~ &gt;</span>
      <input type="text" class="term-input" id="term-input" spellcheck="false" placeholder="type 'help', 'ls', 'stats', 'open steerduino'..." aria-label="Interactive terminal input" />
    </form>
    <div class="term-hint-sub">Interactive zsh • Tab autocomplete • Up/Down history</div>`;

  wrap.innerHTML = html;
  dom.rightBody.innerHTML = '';
  dom.rightBody.appendChild(wrap);

  wrap.querySelectorAll('.copy-mini').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyText(btn.dataset.copy, btn.dataset.label);
    });
  });

  const form = wrap.querySelector('#term-form');
  const input = wrap.querySelector('#term-input');

  wrap.addEventListener('click', (e) => {
    setActivePane('right');
    if (!e.target.closest('a') && !e.target.closest('button')) {
      input.focus();
    }
  });

  input.addEventListener('focus', () => {
    setActivePane('right');
    updateVimModePill();
  });
  input.addEventListener('blur', updateVimModePill);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.termHistory.length && state.termHistoryIdx < state.termHistory.length - 1) {
        state.termHistoryIdx++;
        input.value = state.termHistory[state.termHistoryIdx];
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (state.termHistoryIdx > 0) {
        state.termHistoryIdx--;
        input.value = state.termHistory[state.termHistoryIdx];
      } else {
        state.termHistoryIdx = -1;
        input.value = '';
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const val = input.value.trim();
      const cmds = ['help', 'fastfetch', 'ls', 'stats', 'cat contact.sh', 'open steerduino', 'open M86-tool', 'open dotfiles', 'theme', 'whoami', 'clear'];
      const match = cmds.find(c => c.startsWith(val));
      if (match) input.value = match;
    } else if (e.key === 'Escape') {
      input.blur();
      setActivePane('left');
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runShellCommand(input.value);
    const nextInput = dom.rightBody.querySelector('#term-input');
    if (nextInput) nextInput.focus();
  });

  dom.rightBody.scrollTop = dom.rightBody.scrollHeight;
}

/* ==========================================================================
   Workspace 2 — Telescope Project Explorer & Hardware Telemetry Inspector
   ========================================================================== */
function getFilteredRepos() {
  const q = state.projectQuery.trim().toLowerCase();
  return state.repos.filter(r => {
    if (state.projectFilter !== 'all' && r.category !== state.projectFilter) return false;
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (r.language || '').toLowerCase().includes(q) ||
      r.stack.some(s => s.toLowerCase().includes(q))
    );
  });
}

function renderProjectsLeft() {
  const filtered = getFilteredRepos();
  if (!filtered.some(r => r.name === state.selectedProject) && filtered.length) {
    state.selectedProject = filtered[0].name;
  }

  dom.leftBody.innerHTML = `
    <div class="telescope-header">
      <div class="telescope-search">
        <span class="telescope-prompt">/</span>
        <input type="text" class="telescope-input" id="proj-search" value="${esc(state.projectQuery)}" placeholder="filter repos by name, stack, language..." spellcheck="false" aria-label="Filter projects" />
        <span class="telescope-count">${filtered.length}/${state.repos.length}</span>
      </div>
      <div class="filter-pills" role="group" aria-label="Category filter">
        ${['all', 'embedded', 'linux', 'fullstack'].map(cat => `
          <button class="filter-pill${state.projectFilter === cat ? ' active' : ''}" data-cat="${cat}">${cat}</button>
        `).join('')}
      </div>
    </div>
    <div class="project-list" id="project-list"></div>
  `;

  const listEl = dom.leftBody.querySelector('#project-list');
  const selectedIdx = Math.max(0, filtered.findIndex(r => r.name === state.selectedProject));

  if (!filtered.length) {
    listEl.innerHTML = `<div style="padding:20px 16px;color:var(--text-muted)">No repositories matching "${esc(state.projectQuery)}".</div>`;
  } else {
    filtered.forEach((repo, idx) => {
      const isSel = repo.name === state.selectedProject;
      const rel = isSel ? idx + 1 : Math.abs(idx - selectedIdx);
      const item = document.createElement('div');
      item.className = `project-item${isSel ? ' selected' : ''}`;
      item.dataset.repo = repo.name;
      item.innerHTML = `
        <span class="proj-idx">${rel}</span>
        <div class="proj-main">
          <div class="proj-name-row">
            <span class="proj-name">${esc(repo.name)}</span>
            ${repo.featured ? '<span class="proj-featured-tag">featured</span>' : ''}
          </div>
          <div class="proj-desc-short">${esc(repo.description)}</div>
        </div>
        <div class="proj-meta-right">
          <span>${esc(repo.language)}</span>
          <span>${esc(repo.pushed)}</span>
        </div>
      `;
      item.addEventListener('click', () => {
        setActivePane('left');
        state.selectedProject = repo.name;
        renderProjectsLeft();
        renderProjectInspector();
        if (window.innerWidth <= 860) setMobilePane('right');
      });
      listEl.appendChild(item);
    });
  }

  dom.statusPos.textContent = `${selectedIdx + 1}:${filtered.length}`;

  const searchInput = dom.leftBody.querySelector('#proj-search');
  searchInput.addEventListener('input', (e) => {
    state.projectQuery = e.target.value;
    renderProjectsLeft();
    renderProjectInspector();
    const el = dom.leftBody.querySelector('#proj-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  searchInput.addEventListener('focus', updateVimModePill);
  searchInput.addEventListener('blur', updateVimModePill);

  dom.leftBody.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.projectFilter = btn.dataset.cat;
      renderProjectsLeft();
      renderProjectInspector();
    });
  });
}

function renderProjectInspector() {
  stopTelemetry();
  const repo = state.repos.find(r => r.name === state.selectedProject) || state.repos[0];
  if (!repo) return;

  dom.rightTabs.innerHTML = `
    <div class="win-tab active win-tab-static">inspect — ${esc(repo.name)}</div>
    <span class="tab-right-meta">${esc(repo.category)} • ${esc(repo.pushed)}</span>
  `;
  dom.mobileRightLabel.textContent = `inspect — ${repo.name}`;

  dom.rightBody.innerHTML = `
    <div class="inspector-wrap ws-fade">
      <div class="inspector-head">
        <div class="inspector-title-row">
          <h2 class="inspector-title">${esc(repo.name)}</h2>
          <div class="inspector-actions">
            ${repo.homepage ? `<a class="action-btn" href="${esc(safeUrl(repo.homepage))}" target="_blank" rel="noopener noreferrer">live ↗</a>` : ''}
            <a class="action-btn primary" href="${esc(safeUrl(repo.url))}" target="_blank" rel="noopener noreferrer">github ↗</a>
          </div>
        </div>
        <p class="inspector-sub">${esc(repo.description)}</p>
        <div class="inspector-tags">
          ${repo.stack.map(t => `<span class="tag-chip">${esc(t)}</span>`).join('')}
          ${repo.stars > 0 ? `<span class="tag-chip">★ ${repo.stars}</span>` : ''}
        </div>
      </div>

      <div class="telemetry-box">
        <div class="telemetry-bar">
          <span class="telemetry-label"><span class="live-pulse"></span>${esc(repo.telemetryLabel)}</span>
          <span>OLED 60Hz</span>
        </div>
        <canvas class="telemetry-canvas" id="telemetry-canvas"></canvas>
      </div>

      <div class="arch-diagram-box">
        <div class="section-kicker">System Architecture</div>
        <pre class="arch-pre">${esc(repo.diagram)}</pre>
      </div>

      <div>
        <div class="section-kicker">Engineering Notes</div>
        <ul class="detail-list">
          ${repo.highlights.map(h => `<li>${esc(h)}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;

  const canvas = dom.rightBody.querySelector('#telemetry-canvas');
  startTelemetry(canvas, repo.telemetryMode);
}

/* ==========================================================================
   Workspace 3 — Contact Composer
   ========================================================================== */
function renderContactRight() {
  stopTelemetry();
  dom.rightTabs.innerHTML = `
    <div class="win-tab active win-tab-static">mail — nursherzil@gmail.com</div>
    <span class="tab-right-meta">direct dispatch</span>
  `;
  dom.mobileRightLabel.textContent = 'mail — compose';

  dom.rightBody.innerHTML = `
    <div class="composer-wrap ws-fade">
      <div class="composer-card">
        <div class="section-kicker">Availability &amp; Academic Focus</div>
        <p style="color:var(--text-primary);font-weight:500;margin-bottom:4px;">${esc(PROFILE.status)}</p>
        <p style="color:var(--text-secondary);font-size:12px;">
          Preparing for Fall 2027 undergraduate studies in Computer Science &amp; Computer Engineering.
          Interested in embedded systems, firmware reverse engineering, Linux/Wayland internals, and robotics.
        </p>
      </div>

      <form class="composer-form" id="contact-form">
        <input type="text" name="website" id="msg-hp" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <div class="field-row">
          <div class="field-group">
            <label class="field-label" for="msg-from">from (your name / org)</label>
            <input class="field-input" id="msg-from" type="text" placeholder="Jane Doe — Robotics Lab" maxlength="120" required />
          </div>
          <div class="field-group">
            <label class="field-label" for="msg-reply">reply to (email or @telegram)</label>
            <input class="field-input" id="msg-reply" type="text" placeholder="you@domain.com or @handle" maxlength="120" />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="msg-subject">subject</label>
          <input class="field-input" id="msg-subject" type="text" placeholder="Collaboration / Research / Inquiry" maxlength="160" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="msg-body">message</label>
          <textarea class="field-textarea" id="msg-body" placeholder="Write your message here..." maxlength="3000" required></textarea>
        </div>
        <div class="composer-actions">
          <button type="submit" class="action-btn primary" id="contact-submit">send message →</button>
          <button type="button" class="action-btn" id="copy-email-btn">copy nursherzil@gmail.com</button>
          <a class="action-btn" href="https://t.me/nismo_xn" target="_blank" rel="noopener noreferrer">telegram @nismo_xn ↗</a>
        </div>
        <div class="form-status hidden" id="form-status" role="status"></div>
      </form>
    </div>
  `;

  const form = dom.rightBody.querySelector('#contact-form');
  const submitBtn = dom.rightBody.querySelector('#contact-submit');
  const statusEl = dom.rightBody.querySelector('#form-status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const from = dom.rightBody.querySelector('#msg-from').value.trim();
    const reply = dom.rightBody.querySelector('#msg-reply').value.trim();
    const subject = dom.rightBody.querySelector('#msg-subject').value.trim();
    const message = dom.rightBody.querySelector('#msg-body').value.trim();
    const website = dom.rightBody.querySelector('#msg-hp').value;

    submitBtn.disabled = true;
    submitBtn.textContent = 'sending...';
    statusEl.classList.add('hidden');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, reply, subject, message, website })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      form.reset();
      statusEl.textContent = '✓ Message delivered directly to Nurmukhammad.';
      statusEl.classList.remove('hidden', 'error');
      showToast('Message sent!');
    } catch (err) {
      statusEl.textContent = `! ${err.message} — fallback: opening mail client...`;
      statusEl.classList.remove('hidden');
      statusEl.classList.add('error');
      const mailto = `mailto:nursherzil@gmail.com?subject=${encodeURIComponent(`[Portfolio] ${subject}`)}&body=${encodeURIComponent(`From: ${from}${reply ? ` (${reply})` : ''}\n\n${message}`)}`;
      window.location.href = mailto;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'send message →';
    }
  });

  dom.rightBody.querySelector('#copy-email-btn').addEventListener('click', () => {
    copyText('nursherzil@gmail.com', 'email');
  });

  dom.rightBody.querySelectorAll('input, textarea').forEach(el => {
    el.addEventListener('focus', () => {
      setActivePane('right');
      updateVimModePill();
    });
    el.addEventListener('blur', updateVimModePill);
  });
}

/* ==========================================================================
   Workspace Switching
   ========================================================================== */
function switchWorkspace(ws) {
  state.workspace = ws;
  stopTelemetry();

  document.querySelectorAll('.ws-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.ws === ws);
  });

  if (ws === 'bio') {
    dom.waybarCrumb.textContent = `nvim ~/portfolio/${state.bioTab}`;
    dom.statusFile.textContent = state.bioTab;
    dom.statusFt.textContent = state.bioTab.endsWith('.json') ? 'json' : state.bioTab.endsWith('.sh') ? 'bash' : 'markdown';
    dom.mobileLeftLabel.textContent = `nvim — ${state.bioTab}`;
    dom.mobileRightLabel.textContent = 'zsh — fastfetch';

    dom.leftTabs.innerHTML = ['README.md', 'projects.json', 'contact.sh'].map(tab => `
      <button class="win-tab${state.bioTab === tab ? ' active' : ''}" data-biotab="${tab}" role="tab" aria-selected="${state.bioTab === tab}">${tab}</button>
    `).join('');

    dom.leftTabs.querySelectorAll('.win-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.bioTab = btn.dataset.biotab;
        state.cursorLine = 0;
        switchWorkspace('bio');
      });
    });

    dom.rightTabs.innerHTML = `
      <div class="win-tab active win-tab-static">zsh — ${PROFILE.handle}</div>
      <span class="tab-right-meta">interactive</span>
    `;

    renderNvimBuffer();
    renderBioTerminal();
  } else if (ws === 'projects') {
    dom.waybarCrumb.textContent = 'telescope ~/github/Nurmuhammad-Xusanov';
    dom.statusFile.textContent = 'projects.telescope';
    dom.statusFt.textContent = 'git';
    dom.mobileLeftLabel.textContent = 'telescope — repos';

    dom.leftTabs.innerHTML = `
      <div class="win-tab active win-tab-static">Telescope — Repositories</div>
      <span class="tab-right-meta">${state.ghLive ? 'live' : 'cached'}</span>
    `;

    renderProjectsLeft();
    renderProjectInspector();
  } else if (ws === 'contact') {
    dom.waybarCrumb.textContent = 'nvim ~/portfolio/contact.sh';
    dom.statusFile.textContent = 'contact.sh';
    dom.statusFt.textContent = 'bash';
    dom.mobileLeftLabel.textContent = 'nvim — contact.sh';

    dom.leftTabs.innerHTML = `
      <div class="win-tab active win-tab-static">contact.sh</div>
      <span class="tab-right-meta">chmod +x</span>
    `;

    state.cursorLine = 7;
    renderNvimBuffer();
    renderContactRight();
  }

  setMobilePane('left');
}

function openProjectInWorkspace(repoName) {
  state.selectedProject = repoName;
  state.projectFilter = 'all';
  state.projectQuery = '';
  switchWorkspace('projects');
  if (window.innerWidth <= 860) setMobilePane('right');
}

/* ==========================================================================
   Vim Command Mode (:)
   ========================================================================== */
function openCmdMode(prefill = '') {
  state.cmdMode = true;
  dom.cmdHints.classList.add('hidden');
  dom.cmdMsg.classList.add('hidden');
  dom.cmdForm.classList.remove('hidden');
  dom.cmdInput.value = prefill;
  dom.cmdInput.focus();
  updateVimModePill();
}

function closeCmdMode() {
  state.cmdMode = false;
  dom.cmdForm.classList.add('hidden');
  dom.cmdHints.classList.remove('hidden');
  dom.cmdInput.blur();
  updateVimModePill();
}

function executeVimCommand(raw) {
  const cmd = raw.trim().replace(/^:/, '').toLowerCase();
  closeCmdMode();
  if (!cmd) return;

  if (cmd === 'bio' || cmd === 'home' || cmd === '1') {
    switchWorkspace('bio');
  } else if (cmd === 'projects' || cmd === 'work' || cmd === '2') {
    switchWorkspace('projects');
  } else if (cmd === 'contact' || cmd === '3') {
    switchWorkspace('contact');
  } else if (cmd === 'help' || cmd === 'h') {
    openHelpModal();
  } else if (cmd === 'theme' || cmd === 'colorscheme') {
    toggleTheme();
  } else if (cmd === 'play' || cmd === 'music') {
    audioEngine.toggle();
  } else if (cmd === 'pause') {
    audioEngine.pause();
  } else if (cmd === 'next') {
    audioEngine.nextTrack();
  } else if (cmd === 'cava') {
    toggleCavaPane();
  } else if (cmd === 'github' || cmd === 'gh') {
    window.open(PROFILE.githubUrl, '_blank', 'noopener');
    showCmdMessage(`Opened ${PROFILE.githubUrl}`);
  } else if (cmd === 'q' || cmd === 'q!' || cmd === 'wq' || cmd === 'quit') {
    showCmdMessage('E37: No write since last change — hire Nurmukhammad first', true);
  } else if (cmd === 'sync') {
    localStorage.removeItem('nismo_portfolio_gh_v2');
    triggerGitHubSync();
    showCmdMessage('Syncing live GitHub repositories...');
  } else {
    showCmdMessage(`E492: Not an editor command: :${cmd}`, true);
  }
}

/* ==========================================================================
   Modal & Resizable Hyprland Split
   ========================================================================== */
function openHelpModal() {
  dom.helpModal.classList.remove('hidden');
}

function closeHelpModal() {
  dom.helpModal.classList.add('hidden');
}

function initSplitDrag() {
  let dragging = false;

  dom.splitHandle.addEventListener('pointerdown', (e) => {
    dragging = true;
    dom.splitHandle.classList.add('dragging');
    dom.splitHandle.setPointerCapture(e.pointerId);
    document.body.style.cursor = 'col-resize';
  });

  dom.splitHandle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = dom.tilingStage.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(28, Math.min(72, pct));
    dom.paneLeft.style.flex = `0 0 ${clamped}%`;
    dom.paneRight.style.flex = `1 1 ${100 - clamped}%`;
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    dom.splitHandle.classList.remove('dragging');
    document.body.style.cursor = '';
  };

  dom.splitHandle.addEventListener('pointerup', endDrag);
  dom.splitHandle.addEventListener('pointercancel', endDrag);
  dom.splitHandle.addEventListener('dblclick', () => {
    dom.paneLeft.style.flex = '0 0 51%';
    dom.paneRight.style.flex = '1 1 49%';
  });
}

/* ==========================================================================
   Global Keyboard Shortcuts (Hyprland + Vim)
   ========================================================================== */
function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === 'Escape') {
      if (!dom.helpModal.classList.contains('hidden')) {
        closeHelpModal();
        return;
      }
      if (state.cmdMode) {
        closeCmdMode();
        return;
      }
      if (typing) {
        document.activeElement.blur();
        updateVimModePill();
      }
      return;
    }

    if (typing) return;

    if (e.key === '?') {
      e.preventDefault();
      dom.helpModal.classList.contains('hidden') ? openHelpModal() : closeHelpModal();
      return;
    }
    if (!dom.helpModal.classList.contains('hidden')) return;

    if (e.key === '1') { switchWorkspace('bio'); return; }
    if (e.key === '2') { switchWorkspace('projects'); return; }
    if (e.key === '3') { switchWorkspace('contact'); return; }
    if (e.key === 't') { toggleTheme(); return; }
    if (e.key === 'm') { audioEngine.toggle(); return; }
    if (e.key === 'n') { audioEngine.nextTrack(); showToast(`track -> ${audioEngine.getState().track.name}`); return; }
    if (e.key === ':') { e.preventDefault(); openCmdMode(); return; }

    if (e.key === 'h') { setActivePane('left'); return; }
    if (e.key === 'l') {
      setActivePane('right');
      const termInput = dom.rightBody.querySelector('#term-input');
      if (termInput) termInput.focus();
      return;
    }

    if (e.key === '/' && state.workspace === 'projects') {
      e.preventDefault();
      const search = dom.leftBody.querySelector('#proj-search');
      if (search) search.focus();
      return;
    }

    // Vertical navigation (j/k, arrows, gg/G, Enter)
    if (state.workspace === 'projects') {
      const filtered = getFilteredRepos();
      if (!filtered.length) return;
      const curIdx = Math.max(0, filtered.findIndex(r => r.name === state.selectedProject));
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        state.selectedProject = filtered[Math.min(filtered.length - 1, curIdx + 1)].name;
        renderProjectsLeft();
        renderProjectInspector();
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        state.selectedProject = filtered[Math.max(0, curIdx - 1)].name;
        renderProjectsLeft();
        renderProjectInspector();
      } else if (e.key === 'Enter') {
        const repo = filtered[curIdx];
        if (repo) window.open(repo.url, '_blank', 'noopener');
      }
      return;
    }

    // Neovim buffer navigation (bio & contact)
    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      moveCursor(state.cursorLine + 1);
    } else if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      moveCursor(state.cursorLine - 1);
    } else if (e.key === 'G') {
      e.preventDefault();
      moveCursor(getCurrentBufferLines().length - 1);
    } else if (e.key === 'g') {
      const now = Date.now();
      if (now - state.gPressedAt < 450) {
        moveCursor(0);
        state.gPressedAt = 0;
      } else {
        state.gPressedAt = now;
      }
    } else if (e.key === 'Enter') {
      const line = getCurrentBufferLines()[state.cursorLine];
      if (line?.action) {
        e.preventDefault();
        line.action();
      }
    }
  });
}

/* ==========================================================================
   Background Live GitHub Sync
   ========================================================================== */
async function triggerGitHubSync() {
  try {
    const live = await syncGitHubLive();
    state.ghUser = live.user;
    state.repos = live.repos;
    state.ghLive = true;
    updateGitHubIndicators();

    // Soft-refresh active view without disrupting user typing
    const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
    if (!isTyping) {
      if (state.workspace === 'bio') {
        renderNvimBuffer();
        if (!state.termEntries.length) renderBioTerminal();
      } else if (state.workspace === 'projects') {
        renderProjectsLeft();
        renderProjectInspector();
      }
    }
  } catch {
    // Silent fallback — cached/initial snapshot already rendered at 0ms
  }
}

function syncAudioUI(audioState) {
  const { isPlaying, track } = audioState;
  dom.waybarMedia.classList.toggle('playing', isPlaying);
  dom.waybarPlay.textContent = isPlaying ? '❚❚' : '▶';
  dom.waybarTrack.textContent = track.name;
  dom.cavaDot.classList.toggle('playing', isPlaying);
  dom.cavaPlay.textContent = isPlaying ? '[❚❚ pause]' : '[▶ play]';
  dom.cavaPlay.classList.toggle('active', isPlaying);
}

function toggleCavaPane() {
  const hidden = dom.cavaPane.classList.toggle('hidden');
  if (hidden) {
    stopCava();
    showToast('cava hidden (:cava to restore)');
  } else {
    startCava(dom.cavaCanvas);
    showToast('cava active');
  }
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
function init() {
  setTheme(state.theme);
  updateClock();
  setInterval(updateClock, 1000);
  updateGitHubIndicators();

  // Audio & CAVA wiring
  audioEngine.onChange(syncAudioUI);
  syncAudioUI(audioEngine.getState());
  dom.waybarPlay.addEventListener('click', (e) => {
    e.stopPropagation();
    audioEngine.toggle();
  });
  dom.waybarTrack.addEventListener('click', (e) => {
    e.stopPropagation();
    audioEngine.toggle();
  });
  dom.waybarMedia.addEventListener('click', (e) => {
    if (!e.target.closest('#waybar-next')) {
      audioEngine.toggle();
    }
  });
  dom.waybarNext.addEventListener('click', (e) => {
    e.stopPropagation();
    audioEngine.nextTrack();
    showToast(`track -> ${audioEngine.getState().track.name}`);
  });
  dom.cavaPlay.addEventListener('click', () => audioEngine.toggle());
  dom.cavaPrev.addEventListener('click', () => audioEngine.prevTrack());
  dom.cavaNext.addEventListener('click', () => audioEngine.nextTrack());
  dom.cavaHide.addEventListener('click', toggleCavaPane);
  startCava(dom.cavaCanvas);

  // Wire top bar & buttons
  document.querySelectorAll('.ws-pill').forEach(btn => {
    btn.addEventListener('click', () => switchWorkspace(btn.dataset.ws));
  });

  document.querySelectorAll('.mobile-pane-btn').forEach(btn => {
    btn.addEventListener('click', () => setMobilePane(btn.dataset.pane));
  });

  dom.themeToggle.addEventListener('click', toggleTheme);
  dom.helpBtn.addEventListener('click', openHelpModal);
  dom.helpClose.addEventListener('click', closeHelpModal);
  dom.helpModal.addEventListener('click', (e) => {
    if (e.target === dom.helpModal) closeHelpModal();
  });

  dom.archBtn.addEventListener('click', () => {
    switchWorkspace('bio');
    showToast('Arch Linux (Omarchy) + Hyprland • Vantablack OLED');
  });

  dom.paneLeft.addEventListener('mousedown', () => setActivePane('left'));
  dom.paneRight.addEventListener('mousedown', () => setActivePane('right'));

  // Clickable command hints
  dom.cmdHints.querySelectorAll('.cmd-hint').forEach(btn => {
    btn.addEventListener('click', () => executeVimCommand(btn.dataset.cmd));
  });

  dom.cmdForm.addEventListener('submit', (e) => {
    e.preventDefault();
    executeVimCommand(dom.cmdInput.value);
  });

  initSplitDrag();
  initKeyboard();
  switchWorkspace('bio');

  // Trigger crisp Hyprland spawn animation on next frame
  requestAnimationFrame(() => {
    document.body.classList.remove('booting');
  });

  // Live GitHub sync in background
  triggerGitHubSync();
}

init();
