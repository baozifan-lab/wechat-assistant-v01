// Presentation and navigation only. Business mutations remain in workbench.js.
import {hashFor, routeFor} from './navigation.js';

const $ = id => document.getElementById(id);
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const pageNames = {dashboard: '工作台', tasks: '任务清单', chat: '对话记录', accounts: '账户管理', settings: '系统设置'};
const statusNames = {open: '进行中', blocked: '需处理', done: '已完成', cancelled: '已取消', paused: '已中止'};
const dayKey = value => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(value));
const greetingHour = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Shanghai', hour: '2-digit', hourCycle: 'h23'});
function renderGreeting(value = new Date()) {
  const hour = Number(greetingHour.format(new Date(value)));
  $('dashboardGreeting').textContent = hour >= 5 && hour < 11 ? '早上好'
    : hour >= 11 && hour < 14 ? '中午好'
    : hour >= 14 && hour < 18 ? '下午好' : '晚上好';
}
let latest, signature = '', activeResult = -1, currentLocation;

function stored(key) { try { return localStorage.getItem(key); } catch { return null; } }
function store(key, value) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ } }
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('themeToggle')?.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#181715' : '#faf9f5');
}
setTheme(stored('zhishi-theme') === 'dark');

function setSidebar(open) {
  const wasOpen = document.body.classList.contains('mobile-nav-open');
  const sidebar = $('appSidebar');
  if (matchMedia('(max-width: 720px)').matches) {
    document.body.classList.toggle('mobile-nav-open', open);
    document.body.classList.remove('sidebar-collapsed');
    sidebar.inert = !open;
    $('mainContent').inert = open;
    if (open) {
      sidebar.setAttribute('role', 'dialog'); sidebar.setAttribute('aria-modal', 'true');
      if (!wasOpen) sidebar.querySelector('.nav-link').focus();
    } else {
      sidebar.removeAttribute('role'); sidebar.removeAttribute('aria-modal');
      if (wasOpen) $('sidebarToggle').focus();
    }
  } else {
    document.body.classList.toggle('sidebar-collapsed', !open);
    document.body.classList.remove('mobile-nav-open');
    sidebar.inert = !open;
    $('mainContent').inert = false;
    sidebar.removeAttribute('role'); sidebar.removeAttribute('aria-modal');
    store('zhishi-sidebar', open ? 'open' : 'closed');
  }
  $('sidebarToggle').setAttribute('aria-expanded', String(open));
  $('sidebarToggle').setAttribute('aria-label', open ? '收起侧栏' : '展开侧栏');
}
function updateRoute() {
  const {page, section, task} = routeFor(location.pathname, location.hash);
  const nextLocation = section || page;
  document.title = `${pageNames[page]} · 知事`;
  $('currentPageName').textContent = pageNames[page];
  if (matchMedia('(max-width: 720px)').matches) setSidebar(false);
  if (currentLocation !== nextLocation) {
    if (section === 'tasks') {
      if (!latest) return;
      const tasks = $('dashboardTasks');
      tasks.scrollIntoView({block: 'start'});
      if (!task) tasks.focus({preventScroll: true});
    } else if (currentLocation !== undefined) {
      window.scrollTo(0, 0);
    }
  }
  currentLocation = nextLocation;
}
function renderOverview() {
  const {tasks} = latest, now = new Date(latest.now);
  const counts = Object.fromEntries(Object.keys(statusNames).map(status => [status, tasks.filter(t => t.status === status).length]));
  $('stat-pending').textContent = counts.open;
  $('stat-completed').textContent = counts.done;
  $('stat-scheduled').textContent = counts.blocked;
  $('stat-scheduled').closest('.metric').classList.toggle('needs-attention', counts.blocked > 0);
  const days = Array.from({length: 7}, (_, i) => {
    const date = new Date(now.getTime() - (6 - i) * 86400000);
    const key = dayKey(date);
    return {key, label: key.slice(5).replace('-', '/'), count: tasks.filter(t => dayKey(t.created_at) === key).length};
  });
  const max = Math.max(4, ...days.map(d => d.count));
  const chart = $('activityChart'); chart.replaceChildren();
  const axis = make('div', 'chart-axis');
  for (const n of [max, Math.round(max * .75), Math.round(max * .5), Math.round(max * .25), 0]) axis.append(make('span', '', n));
  const plot = make('div', 'chart-plot');
  for (const day of days) {
    const column = make('div', 'chart-column'), track = make('div', 'chart-track');
    const bar = make('div', 'chart-bar' + (day.count === 0 ? ' is-zero' : ''));
    bar.style.height = `${day.count / max * 100}%`;
    bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `${day.key} 新建 ${day.count} 项任务`);
    bar.title = `${day.key}：${day.count} 项`; track.append(bar);
    if (day.count) track.append(make('span', 'bar-value', day.count));
    column.append(track, make('span', 'chart-date', day.label)); plot.append(column);
  }
  chart.append(axis, plot);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  $('activitySummary').textContent = `近 7 天共新增 ${total} 项`;
  const distribution = $('statusDistribution'); distribution.replaceChildren();
  for (const [status, label] of Object.entries(statusNames)) {
    const count = tasks.filter(t => t.status === status).length;
    if (status === 'paused' && !count) continue;
    const row = make('div', 'distribution-row');
    const labelRow = make('div', 'distribution-label');
    const name = make('span', ''); name.append(make('i', `state-dot state-${status}`), document.createTextNode(label));
    labelRow.append(name, make('strong', '', String(count)));
    const meter = make('div', 'distribution-meter'), fill = make('span', `distribution-fill state-${status}`);
    fill.style.width = `${tasks.length ? count / tasks.length * 100 : 0}%`;
    meter.append(fill); row.append(labelRow, meter); distribution.append(row);
  }
}
function renderSearch() {
  const query = $('commandInput').value.trim().toLowerCase(), results = $('commandResults');
  results.replaceChildren(); activeResult = -1;
  const pages = Object.entries(pageNames).filter(([page, name]) => page !== 'chat' && (!query || name.includes(query)));
  if (pages.length) results.append(make('p', 'command-group', '前往'));
  for (const [page, name] of pages) {
    const link = make('a', 'command-result', name); link.href = hashFor(page);
    link.append(make('span', 'command-result-meta', page === 'tasks' ? '工作台' : '页面')); results.append(link);
  }
  const tasks = (latest?.tasks || []).filter(t => [t.title, t.display_name, t.code, t.id].filter(Boolean).join(' ').toLowerCase().includes(query));
  if (tasks.length) results.append(make('p', 'command-group', '任务'));
  for (const task of tasks.slice(0, 20)) {
    const link = make('a', 'command-result', task.display_name || task.title); link.href = hashFor('tasks', {task: task.id});
    link.append(make('span', 'command-result-meta', task.state_label)); results.append(link);
  }
  if (!pages.length && !tasks.length) results.append(make('p', 'empty-state', '没有匹配的任务或页面，试试其他关键词。'));
  if (!latest) results.append(make('p', 'form-help', '任务数据正在连接，稍后可重试搜索。'));
  results.querySelectorAll('a').forEach(link => link.addEventListener('click', () => $('commandDialog').close()));
}
function openSearch() { renderSearch(); $('commandDialog').showModal(); $('commandInput').focus(); }
export function renderAdmin(state) {
  renderGreeting(state.now);
  const firstRender = !latest;
  latest = state;
  const next = JSON.stringify([state.tasks, dayKey(state.now)]);
  if (signature === next) return;
  signature = next; renderOverview();
  if (firstRender) updateRoute();
  if ($('commandDialog').open) renderSearch();
}
export function initAdmin() {
  renderGreeting();
  setInterval(renderGreeting, 60000);
  $('themeToggle').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark'; setTheme(dark); store('zhishi-theme', dark ? 'dark' : 'light');
  });
  setSidebar(!matchMedia('(max-width: 720px)').matches && stored('zhishi-sidebar') !== 'closed');
  $('sidebarToggle').addEventListener('click', () => setSidebar($('sidebarToggle').getAttribute('aria-expanded') !== 'true'));
  $('sidebarScrim').addEventListener('click', () => setSidebar(false));
  $('mobileSidebarClose').addEventListener('click', () => setSidebar(false));
  matchMedia('(max-width: 720px)').addEventListener('change', e => setSidebar(!e.matches && stored('zhishi-sidebar') !== 'closed'));
  $('openSearch').addEventListener('click', openSearch);
  $('closeSearch').addEventListener('click', () => $('commandDialog').close());
  $('commandInput').addEventListener('input', renderSearch);
  $('commandInput').addEventListener('keydown', event => {
    const links = [...$('commandResults').querySelectorAll('a')];
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault(); if (!links.length) return;
      activeResult = (activeResult + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((link, i) => link.classList.toggle('selected', i === activeResult));
      links[activeResult].scrollIntoView({block: 'nearest'});
    } else if (event.key === 'Enter' && links.length) { event.preventDefault(); links[Math.max(0, activeResult)].click(); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' && document.body.classList.contains('mobile-nav-open')) {
      const links = [...$('appSidebar').querySelectorAll('a[href], button:not([disabled])')].filter(node => node.getClientRects().length);
      const first = links[0], last = links.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if ($('commandDialog').open) $('commandDialog').close();
      else if (!document.querySelector('dialog[open]')) openSearch();
    }
    if (event.key === 'Escape' && document.body.classList.contains('mobile-nav-open')) { setSidebar(false); $('sidebarToggle').focus(); }
  });
  document.addEventListener('zhishi:page', updateRoute);
}
