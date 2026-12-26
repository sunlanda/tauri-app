//! 本地 SQLite 存储：早报、新闻条目、应用设置。
//!
//! 数据库文件位于系统应用数据目录下的 `briefings.db`：
//! - Windows: `%APPDATA%\com.sunlanda.newsbriefing\briefings.db`
//! - macOS:   `~/Library/Application Support/com.sunlanda.newsbriefing/briefings.db`
//! - Linux:   `~/.local/share/com.sunlanda.newsbriefing/briefings.db`

use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::Mutex;

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{Briefing, BriefingSummary, NewsItem};

pub struct Database {
    conn: Mutex<Connection>,
}

fn sql_err(err: rusqlite::Error) -> String {
    format!("数据库操作失败: {err}")
}

impl Database {
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建数据目录失败: {e}"))?;
        }
        let conn = Connection::open(path).map_err(|e| format!("打开数据库失败: {e}"))?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.migrate()?;
        Ok(db)
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>, String> {
        self.conn.lock().map_err(|_| "数据库连接锁异常".to_string())
    }

    fn migrate(&self) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute_batch(
            r#"
            PRAGMA foreign_keys = ON;
            PRAGMA journal_mode = WAL;

            CREATE TABLE IF NOT EXISTS briefings (
                id         TEXT PRIMARY KEY,
                date       TEXT NOT NULL UNIQUE,
                title      TEXT NOT NULL,
                summary    TEXT NOT NULL,
                created_at TEXT NOT NULL,
                is_mock    INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS news_items (
                id           TEXT PRIMARY KEY,
                briefing_id  TEXT NOT NULL REFERENCES briefings(id) ON DELETE CASCADE,
                idx          INTEGER NOT NULL,
                title        TEXT NOT NULL,
                content      TEXT NOT NULL,
                category     TEXT NOT NULL,
                source       TEXT NOT NULL DEFAULT '',
                published_at TEXT,
                tags         TEXT NOT NULL DEFAULT '[]'
            );

            CREATE INDEX IF NOT EXISTS idx_news_items_briefing ON news_items(briefing_id, idx);

            CREATE TABLE IF NOT EXISTS settings (
                key   TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            "#,
        )
        .map_err(sql_err)?;
        Ok(())
    }

    /// 按日期倒序列出所有早报摘要
    pub fn list_briefings(&self) -> Result<Vec<BriefingSummary>, String> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare(
                r#"
                SELECT b.id, b.date, b.title, b.summary, b.created_at, b.is_mock,
                       (SELECT COUNT(*) FROM news_items i WHERE i.briefing_id = b.id) AS item_count,
                       (SELECT COALESCE(SUM(LENGTH(i.title) + LENGTH(i.content) + LENGTH(i.category) + 6), 0)
                          FROM news_items i WHERE i.briefing_id = b.id) AS char_count
                FROM briefings b
                ORDER BY b.date DESC
                "#,
            )
            .map_err(sql_err)?;

        let rows = stmt
            .query_map([], |row| {
                Ok(BriefingSummary {
                    id: row.get(0)?,
                    date: row.get(1)?,
                    title: row.get(2)?,
                    summary: row.get(3)?,
                    created_at: row.get(4)?,
                    is_mock: row.get::<_, i64>(5)? != 0,
                    item_count: row.get(6)?,
                    char_count: row.get(7)?,
                })
            })
            .map_err(sql_err)?;

        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(sql_err)?);
        }
        Ok(out)
    }

    /// 读取一期早报及其全部条目
    pub fn get_briefing(&self, id: &str) -> Result<Option<Briefing>, String> {
        let conn = self.lock()?;

        let briefing = conn
            .query_row(
                "SELECT id, date, title, summary, created_at, is_mock FROM briefings WHERE id = ?1",
                params![id],
                |row| {
                    Ok(Briefing {
                        id: row.get(0)?,
                        date: row.get(1)?,
                        title: row.get(2)?,
                        summary: row.get(3)?,
                        created_at: row.get(4)?,
                        is_mock: row.get::<_, i64>(5)? != 0,
                        items: Vec::new(),
                    })
                },
            )
            .optional()
            .map_err(sql_err)?;

        let Some(mut briefing) = briefing else {
            return Ok(None);
        };

        let mut stmt = conn
            .prepare(
                "SELECT id, briefing_id, idx, title, content, category, source, published_at, tags
                 FROM news_items WHERE briefing_id = ?1 ORDER BY idx ASC",
            )
            .map_err(sql_err)?;

        let rows = stmt
            .query_map(params![id], |row| {
                let tags_json: String = row.get(8)?;
                let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
                Ok(NewsItem {
                    id: row.get(0)?,
                    briefing_id: row.get(1)?,
                    order: row.get(2)?,
                    title: row.get(3)?,
                    content: row.get(4)?,
                    category: row.get(5)?,
                    source: row.get(6)?,
                    published_at: row.get(7)?,
                    tags,
                })
            })
            .map_err(sql_err)?;

        for row in rows {
            briefing.items.push(row.map_err(sql_err)?);
        }
        Ok(Some(briefing))
    }

    /// 新增或更新一期早报（同一天只保留一期）
    pub fn save_briefing(&self, briefing: &Briefing) -> Result<(), String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(sql_err)?;

        // 同一天只保留一期：若此前用另一个 id 存过同一天的早报，先移除
        tx.execute(
            "DELETE FROM briefings WHERE date = ?1 AND id <> ?2",
            params![briefing.date, briefing.id],
        )
        .map_err(sql_err)?;

        tx.execute(
            r#"
            INSERT INTO briefings (id, date, title, summary, created_at, is_mock)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6)
            ON CONFLICT(id) DO UPDATE SET
                date = excluded.date,
                title = excluded.title,
                summary = excluded.summary,
                created_at = excluded.created_at,
                is_mock = excluded.is_mock
            "#,
            params![
                briefing.id,
                briefing.date,
                briefing.title,
                briefing.summary,
                briefing.created_at,
                briefing.is_mock as i64
            ],
        )
        .map_err(sql_err)?;

        tx.execute(
            "DELETE FROM news_items WHERE briefing_id = ?1",
            params![briefing.id],
        )
        .map_err(sql_err)?;

        {
            let mut stmt = tx
                .prepare(
                    "INSERT OR REPLACE INTO news_items
                     (id, briefing_id, idx, title, content, category, source, published_at, tags)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                )
                .map_err(sql_err)?;

            for (index, item) in briefing.items.iter().enumerate() {
                let item_id = if item.id.is_empty() {
                    format!("{}-item-{}", briefing.id, index + 1)
                } else {
                    item.id.clone()
                };
                let idx = if item.order > 0 {
                    item.order
                } else {
                    (index + 1) as i64
                };
                let tags = serde_json::to_string(&item.tags).unwrap_or_else(|_| "[]".to_string());
                stmt.execute(params![
                    item_id,
                    briefing.id,
                    idx,
                    item.title,
                    item.content,
                    item.category,
                    item.source,
                    item.published_at,
                    tags
                ])
                .map_err(sql_err)?;
            }
        }

        tx.commit().map_err(sql_err)?;
        Ok(())
    }

    pub fn delete_briefing(&self, id: &str) -> Result<(), String> {
        let conn = self.lock()?;
        conn.execute("DELETE FROM news_items WHERE briefing_id = ?1", params![id])
            .map_err(sql_err)?;
        conn.execute("DELETE FROM briefings WHERE id = ?1", params![id])
            .map_err(sql_err)?;
        Ok(())
    }

    pub fn get_settings(&self) -> Result<HashMap<String, String>, String> {
        let conn = self.lock()?;
        let mut stmt = conn
            .prepare("SELECT key, value FROM settings")
            .map_err(sql_err)?;
        let rows = stmt
            .query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(sql_err)?;
        let mut map = HashMap::new();
        for row in rows {
            let (key, value) = row.map_err(sql_err)?;
            map.insert(key, value);
        }
        Ok(map)
    }

    pub fn save_settings(&self, settings: &HashMap<String, String>) -> Result<(), String> {
        let mut conn = self.lock()?;
        let tx = conn.transaction().map_err(sql_err)?;
        {
            let mut stmt = tx
                .prepare(
                    "INSERT INTO settings (key, value) VALUES (?1, ?2)
                     ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                )
                .map_err(sql_err)?;
            for (key, value) in settings {
                stmt.execute(params![key, value]).map_err(sql_err)?;
            }
        }
        tx.commit().map_err(sql_err)?;
        Ok(())
    }
}