"""Keep the current workflow stage intact while a task is suspended."""


def running(kind, column):
    """SQL predicate for a worker candidate. Both arguments are fixed identifiers."""
    return f"NOT EXISTS (SELECT 1 FROM task_pauses WHERE task_id='{kind}:' || {column})"


def require_running(db, ident):
    if db.execute('SELECT 1 FROM task_pauses WHERE task_id=?', (ident,)).fetchone():
        raise ValueError('任务已中止，请先继续任务。')
