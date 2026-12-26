import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BASE_CPS,
  BriefingPlayer,
  DEFAULT_SPEECH_SETTINGS,
  SEEK_STEP_SEC,
  buildScript,
  cpsOf,
  effectiveRate,
  estimateBriefingSec,
  toSpeechSettings,
} from "./speech";
import type { ScriptSegment, SpeakRequest, SpeechBackend } from "./speech";
import { DEFAULT_SETTINGS } from "../types";
import type { NewsItem } from "../types";
import { splitSentences } from "./text";

class FakeBackend implements SpeechBackend {
  supported = true;
  requests: SpeakRequest[] = [];
  cancelCount = 0;
  last: SpeakRequest | null = null;

  speak(req: SpeakRequest): void {
    this.requests.push(req);
    this.last = req;
  }

  cancel(): void {
    this.cancelCount++;
    this.last = null;
  }

  /** 模拟当前句子朗读完成 */
  finishSegment(): void {
    this.last?.onEnd?.();
  }

  /** 模拟朗读到当前句子的第 charIndex 个字符 */
  boundary(charIndex: number): void {
    this.last?.onBoundary?.(charIndex);
  }
}

function makeItems(): NewsItem[] {
  return [
    {
      id: "i1",
      briefingId: "b1",
      order: 1,
      title: "标题一",
      content: "这是第一条新闻的第一句话。这是第二条句子，用来测试切分和播放进度！",
      category: "大模型",
      source: "测试源",
      tags: [],
    },
    {
      id: "i2",
      briefingId: "b1",
      order: 2,
      title: "标题二",
      content: "第二条新闻的内容只有一句话。",
      category: "国内科技",
      source: "测试源",
      tags: [],
    },
    {
      id: "i3",
      briefingId: "b1",
      order: 3,
      title: "标题三",
      content: "第三条新闻用来验证上一条和下一条。",
      category: "海外动态",
      source: "测试源",
      tags: [],
    },
  ];
}

/** 根据字符游标找到应当送进语音引擎的片段与偏移 */
function expectedSpeechAt(segments: readonly ScriptSegment[], cursorChars: number): { seg: ScriptSegment; text: string } {
  let index = -1;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (cursorChars >= s.startChar && cursorChars < s.endChar) {
      index = i;
      break;
    }
  }
  if (index < 0) index = segments.length - 1;
  const seg = segments[index];
  const offset = Math.min(Math.floor(cursorChars - seg.startChar), seg.text.length - 1);
  return { seg, text: seg.text.slice(Math.max(0, offset)) };
}

describe("splitSentences", () => {
  it("按中英文标点切句，并给出原文下标", () => {
    const text = "第一句。第二句！第三句？";
    const slices = splitSentences(text);
    expect(slices.map((s) => s.text)).toEqual(["第一句。", "第二句！", "第三句？"]);
    for (const s of slices) {
      expect(text.slice(s.start, s.end)).toBe(s.text);
    }
  });

  it("超长句按逗号继续切开，且下标连续覆盖原文", () => {
    const text = "这是一段很长的文字，它包含了多个逗号分段，用来验证超长句会被继续切开，最终每个片段的长度都不超过上限，并且下标能够还原原文。";
    const slices = splitSentences(text, 16);
    expect(slices.length).toBeGreaterThan(1);
    for (const s of slices) {
      expect(s.text.length).toBeLessThanOrEqual(16);
      expect(text.slice(s.start, s.end)).toBe(s.text);
    }
    // 片段之间只隔着被裁掉的空白/标点，拼接后应能还原原文
    expect(slices.map((s) => s.text).join("")).toBe(text);
  });
});

describe("buildScript", () => {
  it("每条新闻由 片头 + 标题 + 正文句子 组成，字符区间连续", () => {
    const items = makeItems();
    const { segments, totalChars } = buildScript(items);

    expect(segments[0]).toMatchObject({ itemIndex: 0, kind: "intro", text: "第1条，大模型。" });
    expect(segments[1]).toMatchObject({ itemIndex: 0, kind: "title", text: "标题一。" });

    const contentSegs = segments.filter((s) => s.kind === "content");
    const firstItemContent = contentSegs.filter((s) => s.itemIndex === 0).map((s) => s.text).join("");
    expect(firstItemContent).toBe(items[0].content);

    let cursor = 0;
    for (const seg of segments) {
      expect(seg.startChar).toBe(cursor);
      expect(seg.endChar).toBe(cursor + seg.text.length);
      cursor = seg.endChar;
    }
    expect(totalChars).toBe(cursor);
  });
});

describe("语速与语气映射", () => {
  it("实际语速 = 用户语速 × 语气倍率，并带上下限保护", () => {
    expect(effectiveRate({ rate: 1, tone: "warm" })).toBeCloseTo(1);
    expect(effectiveRate({ rate: 1, tone: "calm" })).toBeCloseTo(0.95);
    expect(effectiveRate({ rate: 1.2, tone: "lively" })).toBeCloseTo(1.2 * 1.12);
    // 超出范围的语速会被夹到 [0.5, 2]
    expect(effectiveRate({ rate: 9, tone: "warm" })).toBeCloseTo(2);
    expect(effectiveRate({ rate: 0.01, tone: "warm" })).toBeCloseTo(0.5);
    expect(cpsOf({ rate: 1, tone: "warm" })).toBeCloseTo(BASE_CPS);
    expect(estimateBriefingSec(460, { rate: 1, tone: "warm" })).toBeCloseTo(100);
    expect(toSpeechSettings(DEFAULT_SETTINGS)).toEqual({
      gender: DEFAULT_SETTINGS.voiceGender,
      tone: DEFAULT_SETTINGS.voiceTone,
      rate: DEFAULT_SETTINGS.rate,
      volume: DEFAULT_SETTINGS.volume,
      voiceURI: DEFAULT_SETTINGS.voiceURI,
      autoAdvance: DEFAULT_SETTINGS.autoAdvance,
    });
  });
});

describe("BriefingPlayer", () => {
  let backend: FakeBackend;
  let player: BriefingPlayer;
  let items: NewsItem[];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T08:00:00+08:00"));
    backend = new FakeBackend();
    player = new BriefingPlayer(backend);
    items = makeItems();
    player.load("b1", items);
  });

  afterEach(() => {
    player.dispose();
    vi.useRealTimers();
  });

  it("load 之后处于 idle，游标为 0，高亮第一条", () => {
    const snap = player.getSnapshot();
    expect(snap.status).toBe("idle");
    expect(snap.cursorChars).toBe(0);
    expect(snap.totalChars).toBeGreaterThan(0);
    expect(snap.activeItemIndex).toBe(0);
    expect(snap.activeSegmentIndex).toBe(0);
    expect(snap.durationSec).toBeCloseTo(snap.totalChars / BASE_CPS);
    expect(backend.requests).toHaveLength(0);
  });

  it("play 从片头开始朗读，并按时间推进进度", () => {
    player.play();
    const snap0 = player.getSnapshot();
    expect(snap0.status).toBe("playing");
    expect(backend.last?.text).toBe("第1条，大模型。");
    expect(backend.last?.rate).toBeCloseTo(effectiveRate(DEFAULT_SPEECH_SETTINGS));
    expect(backend.last?.gender).toBe(DEFAULT_SPEECH_SETTINGS.gender);

    vi.advanceTimersByTime(1000);
    const snap1 = player.getSnapshot();
    // 1 秒 ≈ 1 秒 × cps 个字符；片头只有 8 个字符，会被 clamp 在片段末尾
    expect(snap1.cursorChars).toBeCloseTo(Math.min(BASE_CPS, 8));
    expect(snap1.positionSec).toBeCloseTo(Math.min(BASE_CPS, 8) / BASE_CPS);
  });

  it("当前句读完后自动进入下一句（片头 → 标题 → 正文）", () => {
    player.play();
    backend.finishSegment(); // 片头结束
    expect(backend.last?.text).toBe("标题一。");
    expect(player.getSnapshot().activeSegmentIndex).toBe(1);

    backend.finishSegment(); // 标题结束
    expect(backend.last?.text).toBe("这是第一条新闻的第一句话。");
    expect(player.getSnapshot().activeSegmentIndex).toBe(2);
    expect(player.getSnapshot().activeItemIndex).toBe(0);
  });

  it("onboundary 回调会把游标精确推进到已朗读到的字符", () => {
    player.play();
    backend.finishSegment();
    backend.finishSegment(); // 进入第一句正文
    const seg = player.script[2];
    const offset = seg.text.indexOf("第一句话");
    expect(offset).toBeGreaterThan(0);

    backend.boundary(offset);
    expect(player.getSnapshot().cursorChars).toBe(seg.startChar + offset);
    expect(player.getSnapshot().activeSegmentIndex).toBe(2);
  });

  it("pause 会保留当前位置并取消朗读，再次 play 从断点续播", () => {
    player.play();
    backend.finishSegment();
    backend.finishSegment(); // 进入第一句正文（第 3 个片段）
    vi.advanceTimersByTime(2000);
    const beforePause = player.getSnapshot().cursorChars;
    expect(beforePause).toBeGreaterThan(0);

    player.pause();
    const paused = player.getSnapshot();
    expect(paused.status).toBe("paused");
    expect(paused.cursorChars).toBeCloseTo(beforePause);
    const cancelsAfterPause = backend.cancelCount;
    expect(backend.last).toBeNull();

    // 暂停期间时间流逝不应改变进度
    vi.advanceTimersByTime(5000);
    expect(player.getSnapshot().cursorChars).toBeCloseTo(beforePause);
    expect(backend.cancelCount).toBe(cancelsAfterPause);
    expect(backend.requests).toHaveLength(3);

    // 继续播放：从断点（片段中间）送入剩余文本
    player.play();
    const expected = expectedSpeechAt(player.script, paused.cursorChars);
    expect(backend.last?.text).toBe(expected.text);
    expect(player.getSnapshot().status).toBe("playing");
  });

  it("seekBySec(±15) 回退/前进 15 秒，并在播放中立即从新位置继续朗读", () => {
    player.play();
    backend.finishSegment();
    backend.finishSegment(); // 正文第一句
    vi.advanceTimersByTime(4000);
    const start = player.getSnapshot().cursorChars;
    const cps = player.cps;

    // 前进 15 秒
    player.seekBySec(SEEK_STEP_SEC);
    const afterForward = player.getSnapshot().cursorChars;
    expect(afterForward).toBeCloseTo(Math.round(start + 15 * cps), 0);
    let expected = expectedSpeechAt(player.script, afterForward);
    expect(backend.last?.text).toBe(expected.text);

    // 回退 15 秒 → 回到原位置附近（允许取整误差）
    player.seekBySec(-SEEK_STEP_SEC);
    const afterBack = player.getSnapshot().cursorChars;
    expect(Math.abs(afterBack - start)).toBeLessThanOrEqual(1);
    expected = expectedSpeechAt(player.script, afterBack);
    expect(backend.last?.text).toBe(expected.text);

    // 一直回退到最开头会被夹在 0
    player.seekBySec(-999);
    expect(player.getSnapshot().cursorChars).toBe(0);
    expect(backend.last?.text).toBe("第1条，大模型。");
  });

  it("回退 15 秒在已播不足 15 秒时回到 0 并从片头重播", () => {
    player.play();
    backend.finishSegment();
    vi.advanceTimersByTime(1500); // 正在朗读标题段
    expect(player.getSnapshot().cursorChars).toBeGreaterThan(player.script[1].startChar);

    player.seekBySec(-SEEK_STEP_SEC);
    expect(player.getSnapshot().cursorChars).toBe(0);
    expect(player.getSnapshot().activeSegmentIndex).toBe(0);
    expect(backend.last?.text).toBe("第1条，大模型。");
    expect(player.getSnapshot().status).toBe("playing");
  });

  it("暂停状态下 seek 不恢复播放，只移动位置；之后 play 从新位置开始", () => {
    player.play();
    vi.advanceTimersByTime(1000);
    player.pause();
    const pausedAt = player.getSnapshot().cursorChars;

    player.seekBySec(12);
    const moved = player.getSnapshot();
    expect(moved.status).toBe("paused");
    expect(moved.cursorChars).toBeCloseTo(pausedAt + 12 * player.cps, 0);
    expect(backend.last).toBeNull();

    player.play();
    expect(backend.last?.text).toBe(expectedSpeechAt(player.script, moved.cursorChars).text);
  });

  it("nextItem 跳到下一条新闻开头并继续播放，prevItem 先回到本条开头再回上一条", () => {
    player.play();
    expect(player.getSnapshot().activeItemIndex).toBe(0);

    player.nextItem();
    expect(player.getSnapshot().activeItemIndex).toBe(1);
    expect(backend.last?.text).toBe("第2条，国内科技。");
    expect(player.getSnapshot().status).toBe("playing");
    expect(player.getSnapshot().cursorChars).toBe(
      player.script.find((s) => s.itemIndex === 1)!.startChar,
    );

    // 刚进入第 2 条（不足 2.5 秒）→ 上一条回到第 1 条开头
    player.prevItem();
    expect(player.getSnapshot().activeItemIndex).toBe(0);
    expect(backend.last?.text).toBe("第1条，大模型。");

    // 进入第 2 条并已播超过 2.5 秒 → 上一条只回到第 2 条开头
    player.nextItem();
    player.seekBySec(4);
    expect(player.getSnapshot().activeItemIndex).toBe(1);
    player.prevItem();
    expect(player.getSnapshot().activeItemIndex).toBe(1);
    expect(player.getSnapshot().cursorChars).toBe(
      player.script.find((s) => s.itemIndex === 1)!.startChar,
    );
  });

  it("最后一条再点下一条会结束整篇；结束后再 play 从头重播", () => {
    player.jumpToItem(2, true);
    expect(player.getSnapshot().activeItemIndex).toBe(2);
    expect(player.getSnapshot().status).toBe("playing");

    player.nextItem();
    const ended = player.getSnapshot();
    expect(ended.status).toBe("ended");
    expect(ended.cursorChars).toBe(ended.totalChars);
    expect(ended.positionSec).toBeCloseTo(ended.durationSec);
    expect(backend.last).toBeNull();

    player.play();
    expect(player.getSnapshot().status).toBe("playing");
    expect(player.getSnapshot().activeItemIndex).toBe(0);
    expect(backend.last?.text).toBe("第1条，大模型。");
  });

  it("整篇最后一句读完后自动进入 ended", () => {
    player.jumpToItem(2, true);
    let guard = 0;
    while (backend.last && guard++ < 50) backend.finishSegment();
    expect(player.getSnapshot().status).toBe("ended");
    expect(player.getSnapshot().cursorChars).toBe(player.getSnapshot().totalChars);
  });

  it("关闭自动连播后，一条读完会停在条与条之间", () => {
    player.setSettings({ ...DEFAULT_SPEECH_SETTINGS, autoAdvance: false });
    player.play();
    let guard = 0;
    while (player.getSnapshot().activeItemIndex === 0 && backend.last && guard++ < 50) {
      backend.finishSegment();
    }
    const snap = player.getSnapshot();
    expect(snap.status).toBe("paused");
    // 停在第 1 条最后一个片段结束处，也就是第 2 条片头的起点
    expect(snap.cursorChars).toBe(player.script.find((s) => s.itemIndex === 1)!.startChar);
    expect(backend.last).toBeNull();

    player.play();
    expect(backend.last?.text).toBe("第2条，国内科技。");
  });

  it("点击某条新闻：jumpToItem(i, true) 从该条片头开始朗读", () => {
    player.jumpToItem(1, true);
    expect(player.getSnapshot().activeItemIndex).toBe(1);
    expect(player.getSnapshot().status).toBe("playing");
    expect(backend.last?.text).toBe("第2条，国内科技。");
  });

  it("播放中修改音色/语速：退回到当前句开头，用新音色重新朗读这一句", () => {
    player.play();
    backend.finishSegment();
    backend.finishSegment(); // 正文第一句
    vi.advanceTimersByTime(3000);
    const segBefore = player.script[player.getSnapshot().activeSegmentIndex];
    const cursorBefore = player.getSnapshot().cursorChars;
    expect(cursorBefore).toBeGreaterThan(segBefore.startChar);

    player.setSettings({ ...DEFAULT_SPEECH_SETTINGS, rate: 1.5, tone: "lively", gender: "male" });
    const snapAfter = player.getSnapshot();
    expect(snapAfter.cursorChars).toBe(segBefore.startChar);
    expect(snapAfter.activeSegmentIndex).toBe(2);
    expect(backend.last?.rate).toBeCloseTo(effectiveRate({ rate: 1.5, tone: "lively" }));
    expect(backend.last?.pitch).toBeCloseTo(1.15);
    expect(backend.last?.gender).toBe("male");
    expect(backend.last?.text).toBe(segBefore.text);
    // 语速变快后，整篇预计时长变短，当前位置的秒数也按新语速重新换算
    expect(snapAfter.durationSec).toBeLessThan(snapAfter.totalChars / BASE_CPS);
    expect(snapAfter.positionSec).toBeCloseTo(segBefore.startChar / player.cps);
  });

  it("修改设置时自动连播开关变化不会打断朗读", () => {
    player.play();
    const count = backend.requests.length;
    player.setSettings({ ...DEFAULT_SPEECH_SETTINGS, autoAdvance: false });
    expect(backend.requests.length).toBe(count);
    expect(player.getSnapshot().status).toBe("playing");
  });

  it("preview 会暂停正在进行的播报，但不改变播放位置", () => {
    player.play();
    vi.advanceTimersByTime(1000);
    const cursor = player.getSnapshot().cursorChars;
    const countBefore = backend.requests.length;

    player.preview("试听文本");
    expect(backend.requests.length).toBe(countBefore + 1);
    expect(backend.last?.text).toBe("试听文本");
    expect(player.getSnapshot().status).toBe("paused");
    expect(player.getSnapshot().cursorChars).toBeCloseTo(cursor);
  });

  it("不支持语音合成时会给出错误提示并停在 paused", () => {
    const unsupported: SpeechBackend = { supported: false, speak: vi.fn(), cancel: vi.fn() };
    const p = new BriefingPlayer(unsupported);
    p.load("b1", items);
    p.play();
    expect(p.getSnapshot().status).toBe("paused");
    expect(p.getSnapshot().error).toContain("不支持");
    p.dispose();
  });

  it("cancel/interrupted 错误在播放中会自动重试续播，其它错误则暂停并报错", () => {
    player.play();
    backend.last?.onError?.("interrupted");
    vi.advanceTimersByTime(100);
    expect(player.getSnapshot().status).toBe("playing");
    expect(backend.last?.text).toBe("第1条，大模型。");

    backend.last?.onError?.("synthesis-failed");
    expect(player.getSnapshot().status).toBe("paused");
    expect(player.getSnapshot().error).toContain("synthesis-failed");
  });

  it("进度条拖动（seekToChars / seekToSec）与快照一致", () => {
    player.play();
    const total = player.getSnapshot().totalChars;
    player.seekToChars(Math.round(total * 0.5));
    const snap = player.getSnapshot();
    expect(snap.cursorChars).toBe(Math.round(total * 0.5));
    expect(snap.positionSec).toBeCloseTo(snap.cursorChars / player.cps);
    expect(backend.last?.text).toBe(expectedSpeechAt(player.script, snap.cursorChars).text);

    player.seekToSec(snap.durationSec); // 拖到最末尾
    expect(player.getSnapshot().status).toBe("ended");
    expect(player.getSnapshot().cursorChars).toBe(total);
  });
});