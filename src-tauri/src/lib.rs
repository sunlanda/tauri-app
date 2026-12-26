//! 晨读 · AI 科技早报 —— Tauri 后端入口。
//!
//! 后端职责很薄：初始化本地 SQLite 数据库（早报、条目、设置），并通过 `#[tauri::command]`
//! 暴露给前端调用。语音播报在前端通过 Web Speech API 调用系统语音合成引擎完成。

mod crawler;
mod db;
mod models;

use std::collections::HashMap;

use tauri::{Manager, State};

use crate::db::Database;
use crate::models::{Briefing, BriefingSummary, CrawlerStatus};

#[tauri::command]
fn list_briefings(db: State<'_, Database>) -> Result<Vec<BriefingSummary>, String> {
    db.list_briefings()
}

#[tauri::command]
fn get_briefing(db: State<'_, Database>, id: String) -> Result<Option<Briefing>, String> {
    db.get_briefing(&id)
}

#[tauri::command]
fn save_briefing(db: State<'_, Database>, briefing: Briefing) -> Result<(), String> {
    db.save_briefing(&briefing)
}

#[tauri::command]
fn delete_briefing(db: State<'_, Database>, id: String) -> Result<(), String> {
    db.delete_briefing(&id)
}

#[tauri::command]
fn get_settings(db: State<'_, Database>) -> Result<HashMap<String, String>, String> {
    db.get_settings()
}

#[tauri::command]
fn save_settings(db: State<'_, Database>, settings: HashMap<String, String>) -> Result<(), String> {
    db.save_settings(&settings)
}

/// 每日抓取任务的状态说明（阶段二接入真实爬虫后 enabled 变为 true）
#[tauri::command]
fn crawler_status() -> CrawlerStatus {
    CrawlerStatus {
        enabled: false,
        schedule: crawler::DEFAULT_CRAWL_TIME.to_string(),
        note: "MVP 阶段使用本地 Mock 数据；爬虫接入点见 src-tauri/src/crawler.rs".to_string(),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let db = Database::open(&data_dir.join("briefings.db"))?;
            app.manage(db);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_briefings,
            get_briefing,
            save_briefing,
            delete_briefing,
            get_settings,
            save_settings,
            crawler_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}