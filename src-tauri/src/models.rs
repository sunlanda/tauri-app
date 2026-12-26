//! 前后端共享的数据模型。序列化统一使用 camelCase，与前端 TypeScript 类型（src/types.ts）保持一致。

use serde::{Deserialize, Serialize};

/// 一条早报新闻
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewsItem {
    pub id: String,
    pub briefing_id: String,
    /// 在当期早报中的顺序，从 1 开始
    pub order: i64,
    pub title: String,
    /// 简报正文，同时作为语音播报稿
    pub content: String,
    pub category: String,
    #[serde(default)]
    pub source: String,
    #[serde(default)]
    pub published_at: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
}

/// 一期早报（每天一期，包含 10 条新闻）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Briefing {
    pub id: String,
    /// 日期 YYYY-MM-DD，全局唯一
    pub date: String,
    pub title: String,
    pub summary: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub is_mock: bool,
    #[serde(default)]
    pub items: Vec<NewsItem>,
}

/// 列表页使用的早报摘要
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BriefingSummary {
    pub id: String,
    pub date: String,
    pub title: String,
    pub summary: String,
    pub created_at: String,
    pub is_mock: bool,
    pub item_count: i64,
    /// 标题 + 正文字数（含片头提示语估算），用于估算播放时长
    pub char_count: i64,
}

/// 每日抓取任务的状态（阶段二接入真实爬虫后启用）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CrawlerStatus {
    pub enabled: bool,
    pub schedule: String,
    pub note: String,
}