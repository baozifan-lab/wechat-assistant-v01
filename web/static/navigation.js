const pages = new Set(['dashboard', 'chat', 'accounts', 'settings']);

export function routeFor(pathname, hash) {
  const [name, query = ''] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  const task = params.get('task');
  const kind = params.get('kind') || 'all';
  if (name === 'tasks') return {page: 'dashboard', section: 'tasks', task, kind};
  if (name === 'chat' && (!task?.trim() || task === 'assistant')) return {page: 'dashboard', section: 'tasks', kind: 'all'};
  if (pages.has(name)) return {page: name, task, kind};
  const legacy = {'/work': 'work', '/two-stage': 'two', '/abc': 'abc', '/ai-workflow': 'ai'};
  if (legacy[pathname]) return {page: 'dashboard', section: 'tasks', kind: legacy[pathname]};
  if (['/wechat', '/wechat2'].includes(pathname)) return {page: 'accounts', kind: 'all'};
  if (pathname === '/accounts') return {page: 'accounts', kind: 'all'};
  return {page: 'dashboard', kind: 'all'};
}

export function hashFor(page, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
  return '#' + page + (query.size ? '?' + query : '');
}
