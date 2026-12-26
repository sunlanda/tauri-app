/**
 * 语音播报核心：把一篇早报拆成"句子级"的播报脚本，并提供一个可测试的播放控制器。
 *
 * 设计要点：
 * 1. 进度以"字符游标"（cursorChars）为唯一真相，时间 = 字符数 / 语速（cps）。
 *    好处：改语速、换音色时无需重算时间轴，回退/前进 15 秒只需换算成字符偏移。
 * 2. 逐句送入语音引擎（SpeechBackend），避免浏览器一次性朗读长文被截断；
 *    每句结束时自动推进到下一句，直到整篇结束或被暂停。
 * 3. 通过 onboundary（朗读到某个字符）回调 + 定时插值，实时更新进度与当前句高亮。
 */
import { VOICE_TONES } from "../types";
import type { AppSettings, NewsItem, VoiceGender, VoiceTone } from "../types";
import { splitSentences } from "./text";

/** 中文基准语速：语速系数为 1 时每秒朗读的字符数 */
export const BASE_CPS = 4.6;
/** 每次快进/快退的秒数 */
export const SEEK_STEP_SEC = 15;
/** 单个播报片段的最大字数（超过时按逗号继续切分） */
export const MAX_SEGMENT_CHARS = 46;
/** 进度定时刷新间隔（毫秒） */
const TICK_MS = 200;

export type SegmentKind = "intro" | "title" | "content";

export interface ScriptSegment {
  itemIndex: number;
  kind: SegmentKind;
  text: string;
  /** 在整篇播报脚本中的字符区间 [startChar, endChar) */
  startChar: number;
  endChar: number;
  /** 仅 content 片段有：在条目正文中的字符区间 */
  contentStart?: number;
  contentEnd?: number;
}

export interface SpeechSettings {
  gender: VoiceGender;
  tone: VoiceTone;
  rate: number;
  volume: number;
  voiceURI: string;
  autoAdvance: boolean;
}

export const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  gender: "female",
  tone: "warm",
  rate: 1,
  volume: 1,
  voiceURI: "",
  autoAdvance: true,
};

/** 实际语速倍数 = 用户语速 × 语气倍率 */
export function effectiveRate(s: Pick<SpeechSettings, "rate" | "tone">): number {
  const rate = Math.min(2, Math.max(0.5, s.rate));
  return rate * VOICE_TONES[s.tone].rateMul;
}

/** 当前语速下每秒朗读的字符数 */
export function cpsOf(s: Pick<SpeechSettings, "rate" | "tone">): number {
  return BASE_CPS * effectiveRate(s);
}

/** 根据标题和正文构建整篇播报脚本 */
export function buildScript(items: NewsItem[]): { segments: ScriptSegment[]; totalChars: number } {
  const segments: ScriptSegment[] = [];
  let cursor = 0;
  const push = (
    itemIndex: number,
    kind: SegmentKind,
    text: string,
    contentStart?: number,
    contentEnd?: number,
  ) => {
    if (!text) return;
    segments.push({
      itemIndex,
      kind,
      text,
      startChar: cursor,
      endChar: cursor + text.length,
      contentStart,
      contentEnd,
    });
    cursor += text.length;
  };

  items.forEach((item, index) => {
    push(index, "intro", `第${index + 1}条，${item.category}。`);
    const title = item.title.replace(/[。.!！?？]+$/, "");
    push(index, "title", `${title}。`);
    for (const slice of splitSentences(item.content, MAX_SEGMENT_CHARS)) {
      push(index, "content", slice.text, slice.start, slice.end);
    }
  });

  return { segments, totalChars: cursor };
}

export type PlaybackStatus = "idle" | "playing" | "paused" | "ended";

export interface PlayerSnapshot {
  status: PlaybackStatus;
  briefingId: string | null;
  cursorChars: number;
  totalChars: number;
  positionSec: number;
  durationSec: number;
  /** 当前所在条目下标（0 开始），未加载时为 -1 */
  activeItemIndex: number;
  /** 当前所在播报片段下标，未加载时为 -1 */
  activeSegmentIndex: number;
  itemCount: number;
  error: string | null;
}

export interface SpeakRequest {
  text: string;
  rate: number;
  pitch: number;
  volume: number;
  gender: VoiceGender;
  voiceURI?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
  /** 朗读到 text 的第 charIndex 个字符 */
  onBoundary?: (charIndex: number) => void;
}

/** 语音引擎抽象：Web 环境用 Web Speech API 实现，单元测试用假实现。 */
export interface SpeechBackend {
  readonly supported: boolean;
  speak(request: SpeakRequest): void;
  cancel(): void;
}

const EMPTY_SNAPSHOT: PlayerSnapshot = {
  status: "idle",
  briefingId: null,
  cursorChars: 0,
  totalChars: 0,
  positionSec: 0,
  durationSec: 0,
  activeItemIndex: -1,
  activeSegmentIndex: -1,
  itemCount: 0,
  error: null,
};

export class BriefingPlayer {
  private readonly backend: SpeechBackend;
  private items: NewsItem[] = [];
  private segments: ScriptSegment[] = [];
  private totalChars = 0;
  private cursor = 0;
  private status: PlaybackStatus = "idle";
  private settings: SpeechSettings = DEFAULT_SPEECH_SETTINGS;
  private briefingId: string | null = null;

  /** 当前正在朗读的片段下标；-1 表示没有在朗读 */
  private speakingSegIndex = -1;
  /** 当前朗读片段是从第几个字符开始送入引擎的 */
  private speakingOffset = 0;
  /** 本次朗读开始的本地时间戳（ms） */
  private utteranceStartedAt = 0;
  private ticker: ReturnType<typeof setInterval> | null = null;
  /** 每次调用语音引擎自增；过期回调一律忽略，用于处理 seek / 取消时的竞态 */
  private runToken = 0;
  private retryPending = false;
  private error: string | null = null;
  private listeners = new Set<() => void>();
  private snapshot: PlayerSnapshot = EMPTY_SNAPSHOT;

  constructor(backend: SpeechBackend) {
    this.backend = backend;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PlayerSnapshot => this.snapshot;

  get isSupported(): boolean {
    return this.backend.supported;
  }

  /** 当前播报脚本（只读），供界面做逐句高亮 */
  get script(): readonly ScriptSegment[] {
    return this.segments;
  }

  /** 当前有效字符/秒 */
  get cps(): number {
    return cpsOf(this.settings);
  }

  /** 载入一篇早报（会停止当前播报并回到开头） */
  load(briefingId: string, items: NewsItem[]): void {
    this.haltSpeech();
    this.stopTicker();
    this.briefingId = briefingId;
    this.items = items;
    const { segments, totalChars } = buildScript(items);
    this.segments = segments;
    this.totalChars = totalChars;
    this.cursor = 0;
    this.status = "idle";
    this.error = null;
    this.emit();
  }

  setSettings(next: SpeechSettings): void {
    const prev = this.settings;
    this.settings = { ...next };
    const voiceChanged =
      prev.gender !== next.gender ||
      prev.tone !== next.tone ||
      prev.rate !== next.rate ||
      prev.volume !== next.volume ||
      prev.voiceURI !== next.voiceURI;
    if (voiceChanged && this.status === "playing") {
      // 用新音色从当前位置继续朗读：退回到当前句的开头重新读这一句，避免从半个词开始
      const segIdx = this.activeSegmentIndex();
      const seg = this.segments[segIdx];
      if (seg && this.cursor > seg.startChar) this.cursor = seg.startChar;
      this.speakFromCursor();
    } else {
      this.emit();
    }
  }

  play(): void {
    if (this.items.length === 0) return;
    if (this.status === "playing") return;
    if (this.status === "ended" || this.cursor >= this.totalChars) this.cursor = 0;
    if (!this.backend.supported) {
      this.error = "当前系统不支持语音合成（Web Speech API），请检查 WebView 的语音组件";
      this.status = "paused";
      this.emit();
      return;
    }
    this.status = "playing";
    this.error = null;
    this.speakFromCursor();
    this.startTicker();
    this.emit();
  }

  pause(): void {
    if (this.status !== "playing") return;
    this.flushPosition();
    this.haltSpeech();
    this.stopTicker();
    this.status = "paused";
    this.emit();
  }

  toggle(): void {
    if (this.status === "playing") this.pause();
    else this.play();
  }

  /** 停止并回到开头 */
  stop(): void {
    this.haltSpeech();
    this.stopTicker();
    this.cursor = 0;
    this.status = "idle";
    this.error = null;
    this.emit();
  }

  /** 快进/快退若干秒（正数前进，负数回退） */
  seekBySec(deltaSec: number): void {
    if (this.items.length === 0) return;
    this.seekToSec(this.positionSec() + deltaSec);
  }

  seekToSec(sec: number): void {
    if (this.items.length === 0) return;
    this.setCursor(Math.round(sec * this.cps));
  }

  seekToChars(chars: number): void {
    if (this.items.length === 0) return;
    this.setCursor(Math.round(chars));
  }

  /** 跳到某条新闻的开头；autoplay 为 true 时立即开始播报 */
  jumpToItem(index: number, autoplay = false): void {
    const seg = this.firstSegmentOfItem(index);
    if (!seg) return;
    this.cursor = seg.startChar;
    this.error = null;
    if (this.status === "playing") {
      // 正在播报：立刻从新的位置重新送入引擎
      this.speakFromCursor();
      this.emit();
      return;
    }
    if (this.status !== "paused") this.status = "paused";
    if (autoplay) this.play();
    else this.emit();
  }

  /** 下一条新闻；已是最后一条时结束整篇 */
  nextItem(): void {
    if (this.items.length === 0) return;
    const cur = this.activeItemIndex();
    const next = cur + 1;
    if (next >= this.items.length) {
      this.finish();
      return;
    }
    this.jumpToItem(next, this.status === "playing");
  }

  /** 上一条新闻：当前条已播超过 2.5 秒则回到本条开头，否则跳到上一条开头 */
  prevItem(): void {
    if (this.items.length === 0) return;
    const cur = this.activeItemIndex();
    if (cur < 0) return;
    const itemStart = this.firstSegmentOfItem(cur)?.startChar ?? 0;
    const passed = this.cursor - itemStart > 2.5 * this.cps;
    const target = cur === 0 || passed ? cur : cur - 1;
    this.jumpToItem(target, this.status === "playing");
  }

  /** 试听一段文本（会暂停当前播报，但不改变播放位置） */
  preview(text: string): void {
    if (!this.backend.supported) {
      this.error = "当前系统不支持语音合成（Web Speech API）";
      this.emit();
      return;
    }
    if (this.status === "playing") {
      this.flushPosition();
      this.stopTicker();
      this.status = "paused";
    }
    this.haltSpeech();
    this.error = null;
    this.emit();
    const token = this.runToken;
    const s = this.settings;
    this.backend.speak({
      text,
      rate: effectiveRate(s),
      pitch: VOICE_TONES[s.tone].pitch,
      volume: s.volume,
      gender: s.gender,
      voiceURI: s.voiceURI || undefined,
      onError: (msg) => {
        if (token !== this.runToken) return;
        if (msg === "canceled" || msg === "interrupted") return;
        this.error = `语音播报失败：${msg}`;
        this.emit();
      },
    });
  }

  /** 释放定时器并停止语音；实例之后仍可继续使用 */
  dispose(): void {
    this.haltSpeech();
    this.stopTicker();
  }

  // ---------------------------------------------------------------- 内部实现

  private positionSec(): number {
    return this.cursor / this.cps;
  }

  private activeItemIndex(): number {
    const seg = this.segments[this.activeSegmentIndex()];
    return seg ? seg.itemIndex : -1;
  }

  private activeSegmentIndex(): number {
    if (this.status === "playing" && this.speakingSegIndex >= 0) return this.speakingSegIndex;
    if (this.segments.length === 0) return -1;
    return this.segmentIndexAt(this.cursor);
  }

  private segmentIndexAt(chars: number): number {
    if (this.segments.length === 0) return -1;
    if (chars >= this.totalChars) return this.segments.length - 1;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (chars >= seg.startChar && chars < seg.endChar) return i;
    }
    return this.segments.length - 1;
  }

  private firstSegmentOfItem(index: number): ScriptSegment | undefined {
    return this.segments.find((seg) => seg.itemIndex === index);
  }

  private setCursor(chars: number): void {
    const clamped = Math.max(0, Math.min(this.totalChars, chars));
    this.cursor = clamped;
    this.error = null;
    if (this.status === "playing") {
      if (clamped >= this.totalChars) {
        this.finish();
        return;
      }
      this.speakFromCursor();
      this.emit();
      return;
    }
    if (clamped >= this.totalChars) {
      this.status = "ended";
      this.speakingSegIndex = -1;
    } else if (this.status !== "paused") {
      this.status = "paused";
    }
    this.emit();
  }

  private finish(): void {
    this.haltSpeech();
    this.stopTicker();
    this.cursor = this.totalChars;
    this.status = "ended";
    this.speakingSegIndex = -1;
    this.emit();
  }

  /** 递增 token 并取消引擎里尚未完成/正在进行的朗读 */
  private haltSpeech(): void {
    this.runToken++;
    this.speakingSegIndex = -1;
    this.speakingOffset = 0;
    this.retryPending = false;
    this.backend.cancel();
  }

  private speakFromCursor(): void {
    this.haltSpeech();
    let segIndex = this.segmentIndexAt(this.cursor);
    if (segIndex < 0) {
      this.finish();
      return;
    }
    let seg = this.segments[segIndex];
    let offset = Math.floor(this.cursor - seg.startChar);
    if (offset >= seg.text.length) {
      segIndex += 1;
      if (segIndex >= this.segments.length) {
        this.finish();
        return;
      }
      seg = this.segments[segIndex];
      offset = 0;
    }
    this.speakSegment(segIndex, offset);
  }

  private speakSegment(segIndex: number, offset: number): void {
    const seg = this.segments[segIndex];
    if (!seg) {
      this.finish();
      return;
    }
    const token = this.runToken;
    const segStart = seg.startChar;
    const segEnd = seg.endChar;
    this.speakingSegIndex = segIndex;
    this.speakingOffset = offset;
    this.utteranceStartedAt = Date.now();
    const s = this.settings;

    this.backend.speak({
      text: seg.text.slice(offset),
      rate: effectiveRate(s),
      pitch: VOICE_TONES[s.tone].pitch,
      volume: s.volume,
      gender: s.gender,
      voiceURI: s.voiceURI || undefined,
      onBoundary: (charIndex) => {
        if (token !== this.runToken || this.status !== "playing") return;
        const abs = Math.min(segStart + offset + charIndex, segEnd);
        if (abs > this.cursor) {
          this.cursor = abs;
          this.emit();
        }
      },
      onEnd: () => {
        if (token !== this.runToken) return;
        this.cursor = segEnd;
        const next = segIndex + 1;
        if (next >= this.segments.length) {
          this.finish();
          return;
        }
        const nextSeg = this.segments[next];
        if (!this.settings.autoAdvance && nextSeg.itemIndex !== seg.itemIndex) {
          // 一条播完：停在当前条末尾，等待用户点"下一条"或继续
          this.haltSpeech();
          this.stopTicker();
          this.status = "paused";
          this.emit();
          return;
        }
        if (this.status === "playing") this.speakSegment(next, 0);
      },
      onError: (msg) => {
        if (token !== this.runToken) return;
        if (msg === "canceled" || msg === "interrupted") {
          // 某些 WebView 在窗口失焦或短暂打断时会抛 interrupted，若仍在播放态则自动续播
          if (this.status === "playing" && !this.retryPending) {
            this.retryPending = true;
            setTimeout(() => {
              this.retryPending = false;
              if (token === this.runToken && this.status === "playing") this.speakFromCursor();
            }, 80);
          }
          return;
        }
        this.haltSpeech();
        this.stopTicker();
        this.status = "paused";
        this.error = `语音播报失败：${msg}`;
        this.emit();
      },
    });
    this.emit();
  }

  private startTicker(): void {
    this.stopTicker();
    this.ticker = setInterval(() => this.tick(), TICK_MS);
  }

  private stopTicker(): void {
    if (this.ticker !== null) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  /** 按时间估算当前应到的字符位置（在片段内截断） */
  private estimatedCursor(): number {
    if (this.speakingSegIndex < 0) return this.cursor;
    const seg = this.segments[this.speakingSegIndex];
    if (!seg) return this.cursor;
    const elapsedSec = (Date.now() - this.utteranceStartedAt) / 1000;
    const est = Math.min(seg.startChar + this.speakingOffset + elapsedSec * this.cps, seg.endChar);
    return Math.max(this.cursor, est);
  }

  private tick(): void {
    if (this.status !== "playing" || this.speakingSegIndex < 0) return;
    const next = this.estimatedCursor();
    if (next > this.cursor) {
      this.cursor = next;
      this.emit();
    }
  }

  private flushPosition(): void {
    if (this.status !== "playing" || this.speakingSegIndex < 0) return;
    this.cursor = Math.max(this.cursor, Math.min(this.estimatedCursor(), this.totalChars));
  }

  private buildSnapshot(): PlayerSnapshot {
    if (this.segments.length === 0 && this.briefingId === null) return EMPTY_SNAPSHOT;
    const cps = this.cps;
    const segIndex = this.activeSegmentIndex();
    const seg = this.segments[segIndex];
    return {
      status: this.status,
      briefingId: this.briefingId,
      cursorChars: this.cursor,
      totalChars: this.totalChars,
      positionSec: this.cursor / cps,
      durationSec: this.totalChars / cps,
      activeItemIndex: seg ? seg.itemIndex : -1,
      activeSegmentIndex: seg ? segIndex : -1,
      itemCount: this.items.length,
      error: this.error,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }
}

/** 从应用设置中提取播报相关配置 */
export function toSpeechSettings(s: AppSettings): SpeechSettings {
  return {
    gender: s.voiceGender,
    tone: s.voiceTone,
    rate: s.rate,
    volume: s.volume,
    voiceURI: s.voiceURI,
    autoAdvance: s.autoAdvance,
  };
}

/** 估算一期早报在默认语速下的播放秒数（用于列表页展示"约 X 分钟"） */
export function estimateBriefingSec(charCount: number, settings?: Pick<SpeechSettings, "rate" | "tone">): number {
  const cps = cpsOf(settings ?? DEFAULT_SPEECH_SETTINGS);
  return charCount / cps;
}