# 多人数据库迁移入口

第二轮文档中的 `001_multi_user_schema.sql` 是历史草案，不是 v0.2.0 的执行入口。多人实现使用 `zhishi/team/schema.sql`、`TeamStore` 的事务和版本校验，以及副本迁移工具。

新库初始化：`python scripts/team_admin.py init --database data/team.sqlite3`。

旧库复制迁移：`python scripts/team_admin.py import --source data/pilot.sqlite3 --database data/team-import.sqlite3`。

工具会安全输入管理员口令；原库保留，旧21张表归档，旧通知和提醒不自动重放。迁移副本完成核对之前，不切换正式运行。完整操作见 [后端运行说明](../docs/team-backend/OPERATIONS.md)。
