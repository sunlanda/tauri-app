/** 早报与播报相关的核心类型定义（前后端共享的字段命名，Rust 侧使用 camelCase 序列化）。 */

export type VoiceGender = "female" | "male";

export type VoiceTone = "calm" | "warm" | "anchor" | "lively";

export type DataSourceKind = "local" | "cloud";

export interface NewsItem {
  id: string;
  briefingId: string;
  /** 在当期早报中的顺序，从 1 开始 */
  order: number;
  title: string;
  /** 简报正文，同时作为语音播报稿 */
  content: string;
  category: string;
  source: string;
  publishedAt?: string;
  tags: string[];
}

export interface Briefing {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  summary: string;
  createdAt: string;
  isMock: boolean;
  items: NewsItem[];
}

export interface BriefingSummary {
  id: string;
  date: string;
  title: string;
  summary: string;
  createdAt: string;
  isMock: boolean;
  itemCount: number;
  /** 当期全部标题 + 正文字数，用于估算播放时长 */
  charCount: number;
}

export interface AppSettings {
  voiceGender: VoiceGender;
  voiceTone: VoiceTone;
  /** 用户语速倍数 0.75 ~ 1.5，实际语速 = rate × 语气倍率 */
  rate: number;
  /** 0 ~ 1 */
  volume: number;
  /** 指定系统语音（voiceURI）；空字符串表示按性别自动择优 */
  voiceURI: string;
  /** 播完一条是否自动播下一条 */
  autoAdvance: boolean;
  dataSource: DataSourceKind;
  /** 云端数据源地址（预留，阶段二接入） */
  cloudApiBase: string;
  /** 每日抓取时间 HH:mm（预留，阶段二接入爬虫） */
  crawlTime: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  voiceGender: "female",
  voiceTone: "warm",
  rate: 1,
  volume: 1,
  voiceURI: "",
  autoAdvance: true,
  dataSource: "local",
  cloudApiBase: "",
  crawlTime: "05:00",
};

export interface VoiceTonePreset {
  id: VoiceTone;
  label: string;
  description: string;
  /** 相对语速倍率 */
  rateMul: number;
  /** 音高系数（Web Speech API：0 ~ 2，1 为默认） */
  pitch: number;
}

export const VOICE_TONES: Record<VoiceTone, VoiceTonePreset> = {
  calm: {
    id: "calm",
    label: "沉稳",
    description: "低沉平稳，适合深度资讯",
    rateMul: 0.95,
    pitch: 0.9,
  },
  warm: {
    id: "warm",
    label: "温和",
    description: "亲和自然，像同事在聊天",
    rateMul: 1,
    pitch: 1.05,
  },
  anchor: {
    id: "anchor",
    label: "播报",
    description: "字正腔圆，新闻主播感",
    rateMul: 1.05,
    pitch: 1,
  },
  lively: {
    id: "lively",
    label: "活力",
    description: "明快轻巧，通勤提神",
    rateMul: 1.12,
    pitch: 1.15,
  },
};

export const VOICE_TONE_LIST: VoiceTonePreset[] = [
  VOICE_TONES.calm,
  VOICE_TONES.warm,
  VOICE_TONES.anchor,
  VOICE_TONES.lively,
];