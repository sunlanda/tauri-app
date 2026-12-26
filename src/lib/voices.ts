/** 系统语音（SpeechSynthesisVoice）的筛选与性别识别。 */
import type { VoiceGender } from "../types";

export interface VoiceOption {
  uri: string;
  name: string;
  lang: string;
  localService: boolean;
  gender: VoiceGender | null;
}

/** 常见中文系统语音的名字特征（Edge/Chrome 的微软语音、macOS 的婷婷等） */
const FEMALE_HINTS = [
  "xiaoxiao", "晓晓", "曉曉", "xiaoyi", "小艺", "晓伊", "曉伊",
  "huihui", "慧慧", "yaoyao", "瑶瑶", "xiaohan", "晓涵", "xiaomeng", "晓梦",
  "xiaomo", "晓墨", "xiaoxuan", "晓萱", "xiaoyan", "晓颜", "xiaorui", "晓睿",
  "xiaoshuang", "晓双", "xiaoyou", "晓悠", "xiaochen", "晓辰", "xiaoqiu", "晓秋",
  "xiaobei", "晓北", "xiaoni", "晓妮", "xiaoshu", "晓舒", "tingting", "婷婷",
  "lili", "莉莉", "meijia", "美佳", "sinji", "善怡", "hiupsin", "雅婷", "yating",
  "female", "女", "woman",
];

const MALE_HINTS = [
  "yunxi", "云希", "雲希", "yunjian", "云健", "yunyang", "云扬", "云扬",
  "yunfeng", "云枫", "yunye", "云野", "yunze", "云泽", "yunhao", "云皓",
  "yunjie", "云杰", "yunxia", "云夏", "kangkang", "康康", "zhiming", "志明",
  "yunxi", "云希", "male", "男", "man",
];

/** 根据语音名称/URI 猜测性别；识别不出返回 null。 */
export function detectVoiceGender(name: string, uri = ""): VoiceGender | null {
  const text = `${name} ${uri}`.toLowerCase();
  // 先判女声，避免 "female" 被 "male" 误匹配
  for (const hint of FEMALE_HINTS) {
    if (text.includes(hint)) return "female";
  }
  for (const hint of MALE_HINTS) {
    if (text.includes(hint)) return "male";
  }
  return null;
}

export function isChineseVoice(voice: { lang: string; name?: string }): boolean {
  const lang = (voice.lang || "").toLowerCase().replace("_", "-");
  return lang.startsWith("zh") || lang.startsWith("cmn");
}

/** 列出系统里可用的中文语音（供设置页下拉选择）。 */
export function listChineseVoices(voices: SpeechSynthesisVoice[]): VoiceOption[] {
  return voices
    .filter((v) => isChineseVoice(v))
    .map((v) => ({
      uri: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
      gender: detectVoiceGender(v.name, v.voiceURI),
    }))
    .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

function isZhCN(lang: string): boolean {
  return lang.toLowerCase().replace("_", "-").startsWith("zh-cn");
}

function isPremium(voice: SpeechSynthesisVoice): boolean {
  return /natural|neural|premium|enhanced|online/i.test(voice.name);
}

/**
 * 挑选要使用的语音：
 * 1. 指定了 voiceURI 且存在 → 直接使用；
 * 2. 否则在中文语音里优先选与目标性别匹配的，其次 zh-CN、Natural/Neural 音质；
 * 3. 没有匹配项时退回任意中文语音，再退回 null（交给系统默认）。
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  opts: { gender: VoiceGender; voiceURI?: string },
): SpeechSynthesisVoice | null {
  if (opts.voiceURI) {
    const exact = voices.find((v) => v.voiceURI === opts.voiceURI);
    if (exact) return exact;
  }
  const zh = voices.filter((v) => isChineseVoice(v));
  if (zh.length === 0) return null;

  const score = (v: SpeechSynthesisVoice): number => {
    let s = 0;
    const g = detectVoiceGender(v.name, v.voiceURI);
    if (g === opts.gender) s += 6;
    else if (g !== null) s -= 4;
    if (isZhCN(v.lang)) s += 3;
    if (isPremium(v)) s += 2;
    if (v.localService) s += 1;
    return s;
  };

  return [...zh].sort((a, b) => score(b) - score(a))[0] ?? null;
}