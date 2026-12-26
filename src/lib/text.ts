/** 文本切分、日期与时长格式化等纯函数工具。 */

export interface TextSlice {
  text: string;
  /** 在原文中的起始下标（含） */
  start: number;
  /** 在原文中的结束下标（不含） */
  end: number;
}

const TERMINATORS = "。！？!?；;…\n";
const CLOSERS = "”’」』）)\"'】》";
const SOFT_BREAKS = "，,、：:";

/** 去掉首尾空白并校正 start/end，空串则跳过。 */
function pushTrimmed(out: TextSlice[], text: string, start: number, end: number): void {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (e > s) out.push({ text: text.slice(s, e), start: s, end: e });
}

/** 超长句按逗号/顿号/冒号切成不超过 maxLen 的片段。 */
function splitBySoftBreaks(text: string, start: number, end: number, maxLen: number): TextSlice[] {
  const out: TextSlice[] = [];
  let segStart = start;
  let lastBreak = -1;
  for (let i = start; i < end; i++) {
    if (SOFT_BREAKS.includes(text[i])) lastBreak = i + 1;
    const len = i + 1 - segStart;
    if (len >= maxLen) {
      const cut = lastBreak > segStart ? lastBreak : i + 1;
      pushTrimmed(out, text, segStart, cut);
      segStart = cut;
      lastBreak = -1;
    }
  }
  if (segStart < end) pushTrimmed(out, text, segStart, end);
  return out;
}

/**
 * 把一段文本切成适合语音播报的短句。
 * 返回的每个片段都带有在原文中的起止下标，方便做"当前句"高亮。
 */
export function splitSentences(text: string, maxLen = 46): TextSlice[] {
  const raw: TextSlice[] = [];
  let start = 0;
  let i = 0;
  while (i < text.length) {
    if (TERMINATORS.includes(text[i])) {
      let j = i + 1;
      while (j < text.length && (TERMINATORS.includes(text[j]) || CLOSERS.includes(text[j]))) j++;
      pushTrimmed(raw, text, start, j);
      start = j;
      i = j;
    } else {
      i++;
    }
  }
  pushTrimmed(raw, text, start, text.length);

  const result: TextSlice[] = [];
  for (const s of raw) {
    if (s.text.length <= maxLen) result.push(s);
    else result.push(...splitBySoftBreaks(text, s.start, s.end, maxLen));
  }
  return result;
}

/** 把秒数格式化为 m:ss（超过 1 小时为 h:mm:ss）。 */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** 把 "YYYY-MM-DD" 解析为本地时区的 Date（避免 new Date('YYYY-MM-DD') 按 UTC 解析）。 */
export function parseDay(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map((v) => Number(v));
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 本地时区的 YYYY-MM-DD。 */
export function toDayString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayString(): string {
  return toDayString(new Date());
}

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** "12月26日" */
export function formatMonthDay(dateStr: string): string {
  const d = parseDay(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** "12月26日 周六" */
export function formatDateCN(dateStr: string): string {
  const d = parseDay(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS[d.getDay()]}`;
}

/** "2026年12月26日 周六" */
export function formatDateFullCN(dateStr: string): string {
  const d = parseDay(dateStr);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS[d.getDay()]}`;
}

/** 相对今天的标签：今天 / 昨天 / 前天，其余返回空串。 */
export function relativeDayLabel(dateStr: string, now: Date = new Date()): string {
  const target = parseDay(dateStr);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today.getTime() - target.getTime()) / 86400000);
  if (diff === 0) return "今天";
  if (diff === 1) return "昨天";
  if (diff === 2) return "前天";
  return "";
}

/** 简单的字符串哈希（用于 Mock 数据按日期轮换），返回非负整数。 */
export function hashString(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
  }
  return h;
}