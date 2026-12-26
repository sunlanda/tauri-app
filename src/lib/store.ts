/**
 * 数据访问层：统一封装"本地 SQLite（Tauri 运行时）"与"localStorage（纯浏览器调试）"两种实现。
 * 界面只依赖这里的函数，不关心底层存储。
 */
import { invoke } from "@tauri-apps/api/core";
import { DEFAULT_SETTINGS, VOICE_TONES } from "../types";
import type { AppSettings, Briefing, BriefingSummary, DataSourceKind, VoiceGender, VoiceTone } from "../types";
import { MOCK_BRIEFINGS, createMockBriefingForDate } from "../data/mockBriefings";
import { todayString } from "./text";

const LS_BRIEFINGS = "news-briefing:briefings";
const LS_SETTINGS = "news-briefing:settings";

/** 是否运行在 Tauri WebView 中（否则为普通浏览器，例如 `pnpm dev` 直接打开） */
export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function toSummary(briefing: Briefing): BriefingSummary {
  let charCount = 0;
  for (const item of briefing.items) charCount += item.title.length + item.content.length + item.category.length + 6;
  return {
    id: briefing.id,
    date: briefing.date,
    title: briefing.title,
    summary: briefing.summary,
    createdAt: briefing.createdAt,
    isMock: briefing.isMock,
    itemCount: briefing.items.length,
    charCount,
  };
}

function sortByDateDesc<T extends { date: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// ---------------------------------------------------------------- localStorage 实现（浏览器调试用）

function readLocalBriefings(): Briefing[] {
  try {
    const raw = localStorage.getItem(LS_BRIEFINGS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Briefing[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBriefings(list: Briefing[]): void {
  localStorage.setItem(LS_BRIEFINGS, JSON.stringify(list));
}

// ---------------------------------------------------------------- 对外 API

export async function listBriefings(): Promise<BriefingSummary[]> {
  if (isTauriRuntime()) {
    return invoke<BriefingSummary[]>("list_briefings");
  }
  return sortByDateDesc(readLocalBriefings()).map(toSummary);
}

export async function getBriefing(id: string): Promise<Briefing | null> {
  if (isTauriRuntime()) {
    return invoke<Briefing | null>("get_briefing", { id });
  }
  return readLocalBriefings().find((b) => b.id === id) ?? null;
}

export async function saveBriefing(briefing: Briefing): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("save_briefing", { briefing });
    return;
  }
  const list = readLocalBriefings().filter((b) => b.id !== briefing.id && b.date !== briefing.date);
  list.push(briefing);
  writeLocalBriefings(sortByDateDesc(list));
}

export async function deleteBriefing(id: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("delete_briefing", { id });
    return;
  }
  writeLocalBriefings(readLocalBriefings().filter((b) => b.id !== id));
}

function coerceSettings(raw: Record<string, unknown>): AppSettings {
  const s: AppSettings = { ...DEFAULT_SETTINGS };
  if (raw.voiceGender === "female" || raw.voiceGender === "male") {
    s.voiceGender = raw.voiceGender as VoiceGender;
  }
  if (typeof raw.voiceTone === "string" && raw.voiceTone in VOICE_TONES) {
    s.voiceTone = raw.voiceTone as VoiceTone;
  }
  if (raw.rate !== undefined && raw.rate !== "" && Number.isFinite(Number(raw.rate))) {
    s.rate = Math.min(1.5, Math.max(0.75, Number(raw.rate)));
  }
  if (raw.volume !== undefined && raw.volume !== "" && Number.isFinite(Number(raw.volume))) {
    s.volume = Math.min(1, Math.max(0, Number(raw.volume)));
  }
  if (typeof raw.voiceURI === "string") s.voiceURI = raw.voiceURI;
  if (raw.autoAdvance === true || raw.autoAdvance === "true") s.autoAdvance = true;
  if (raw.autoAdvance === false || raw.autoAdvance === "false") s.autoAdvance = false;
  if (raw.dataSource === "local" || raw.dataSource === "cloud") {
    s.dataSource = raw.dataSource as DataSourceKind;
  }
  if (typeof raw.cloudApiBase === "string") s.cloudApiBase = raw.cloudApiBase;
  if (typeof raw.crawlTime === "string" && /^\d{2}:\d{2}$/.test(raw.crawlTime)) {
    s.crawlTime = raw.crawlTime;
  }
  return s;
}

function settingsToMap(s: AppSettings): Record<string, string> {
  return {
    voiceGender: s.voiceGender,
    voiceTone: s.voiceTone,
    rate: String(s.rate),
    volume: String(s.volume),
    voiceURI: s.voiceURI,
    autoAdvance: String(s.autoAdvance),
    dataSource: s.dataSource,
    cloudApiBase: s.cloudApiBase,
    crawlTime: s.crawlTime,
  };
}

export async function getSettings(): Promise<AppSettings> {
  if (isTauriRuntime()) {
    const map = await invoke<Record<string, string>>("get_settings");
    return coerceSettings(map ?? {});
  }
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    return coerceSettings(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("save_settings", { settings: settingsToMap(settings) });
    return;
  }
  localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
}

/** 首次启动（数据库为空）时写入 Mock 种子数据 */
export async function ensureSeeded(): Promise<void> {
  const existing = await listBriefings();
  if (existing.length > 0) return;
  for (const briefing of MOCK_BRIEFINGS) {
    await saveBriefing(briefing);
  }
}

/**
 * 生成"今日早报"：已存在则直接返回，不存在则用 Mock 生成器创建一期（演示每日 05:00 抓取汇总的流程）。
 */
export async function generateTodayBriefing(): Promise<{ created: boolean; briefing: Briefing }> {
  const today = todayString();
  const existing = (await listBriefings()).find((b) => b.date === today);
  if (existing) {
    const full = await getBriefing(existing.id);
    if (full) return { created: false, briefing: full };
  }
  const briefing = createMockBriefingForDate(today);
  await saveBriefing(briefing);
  return { created: true, briefing };
}