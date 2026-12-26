//! 每日抓取（阶段二）的接入点 —— 当前版本尚未启用，前端使用本地 Mock 数据。
//!
//! 规划的实现路径：
//! 1. **调度**：应用启动后在后台线程中循环，每分钟检查一次本地时间，命中 `crawlTime`（默认 05:00）
//!    且当天还没有早报时触发一次抓取；也可以改为由云端定时任务（如 GitHub Actions cron）触发后写入云端库。
//! 2. **采集**：拉取公开的科技资讯源（RSS / 官方博客 / News API），例如
//!    OpenAI Newsroom、Anthropic News、Hugging Face Blog、机器之心、量子位、36氪、IT之家、The Verge、
//!    TechCrunch、Reuters Technology 等。
//! 3. **筛选与摘要**：按「大模型 / AI 应用 / 国内科技 / 海外动态 / 芯片算力 / 政策资本」分类、去重，
//!    调用大模型把当天的资讯压缩成 10 条简报，每条生成 60~120 字的口播稿（写入 `NewsItem.content`）。
//! 4. **落库**：复用 `crate::db::Database::save_briefing` 写入 SQLite（或通过云端 API 写入云端数据库）。
//!
//! 前端已经按「每天一期、每期 10 条」的数据结构工作，所以阶段二只需要把 `fetch_daily_briefing`
//! 的真实实现填上即可，界面无需改动。

/// 默认的每日抓取时间（本地时间）
pub const DEFAULT_CRAWL_TIME: &str = "05:00";

/// 把 "HH:mm" 解析为从 0 点起算的分钟数；格式非法返回 None。
#[allow(dead_code)] // 阶段二调度器使用
pub fn parse_hhmm(input: &str) -> Option<u32> {
    let (hour_text, minute_text) = input.trim().split_once(':')?;
    let hour: u32 = hour_text.parse().ok()?;
    let minute: u32 = minute_text.parse().ok()?;
    if hour < 24 && minute < 60 {
        Some(hour * 60 + minute)
    } else {
        None
    }
}

/// 距离下一次每日抓取还有多少秒。
/// `now_min_of_day` 为当前时刻距当天 0 点的分钟数，`crawl_min_of_day` 为抓取时间点。
#[allow(dead_code)] // 阶段二调度器使用
pub fn seconds_until_next_run(now_min_of_day: u32, crawl_min_of_day: u32) -> u32 {
    let day = 24 * 60;
    let now = now_min_of_day % day;
    let crawl = crawl_min_of_day % day;
    let diff = if crawl > now { crawl - now } else { day - now + crawl };
    diff * 60
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_and_invalid_times() {
        assert_eq!(parse_hhmm("05:00"), Some(300));
        assert_eq!(parse_hhmm("23:59"), Some(1439));
        assert_eq!(parse_hhmm("24:00"), None);
        assert_eq!(parse_hhmm("5点"), None);
    }

    #[test]
    fn computes_seconds_until_next_run() {
        // 04:30 → 05:00 还有 30 分钟
        assert_eq!(seconds_until_next_run(4 * 60 + 30, 5 * 60), 30 * 60);
        // 05:00 整 → 视为已过，等明天（24 小时）
        assert_eq!(seconds_until_next_run(5 * 60, 5 * 60), 24 * 3600);
        // 23:00 → 次日 05:00 还有 6 小时
        assert_eq!(seconds_until_next_run(23 * 60, 5 * 60), 6 * 3600);
    }
}