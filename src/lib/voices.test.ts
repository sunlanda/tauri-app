import { describe, expect, it } from "vitest";
import { detectVoiceGender, listChineseVoices, pickVoice } from "./voices";

function fakeVoice(name: string, lang: string, localService = true): SpeechSynthesisVoice {
  return {
    name,
    lang,
    localService,
    voiceURI: name,
    default: false,
  } as SpeechSynthesisVoice;
}

const VOICES: SpeechSynthesisVoice[] = [
  fakeVoice("Google US English", "en-US"),
  fakeVoice("Microsoft Huihui - Chinese (Simplified, PRC)", "zh-CN"),
  fakeVoice("Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)", "zh-CN", false),
  fakeVoice("Microsoft Yunxi Online (Natural) - Chinese (Mainland)", "zh-CN", false),
  fakeVoice("Tingting", "zh-CN"),
  fakeVoice("Meijia", "zh-TW"),
];

describe("detectVoiceGender", () => {
  it("识别常见中文语音的性别", () => {
    expect(detectVoiceGender("Microsoft Xiaoxiao Online (Natural)")).toBe("female");
    expect(detectVoiceGender("Microsoft Yunxi Online (Natural)")).toBe("male");
    expect(detectVoiceGender("Microsoft Huihui Desktop")).toBe("female");
    expect(detectVoiceGender("Microsoft Kangkang")).toBe("male");
    expect(detectVoiceGender("Tingting")).toBe("female");
    expect(detectVoiceGender("Voice female")).toBe("female");
    expect(detectVoiceGender("Voice male")).toBe("male");
    expect(detectVoiceGender("Some Unknown Voice")).toBeNull();
  });
});

describe("pickVoice", () => {
  it("女声优先选到 Xiaoxiao，男声优先选到 Yunxi", () => {
    expect(pickVoice(VOICES, { gender: "female" })?.name).toContain("Xiaoxiao");
    expect(pickVoice(VOICES, { gender: "male" })?.name).toContain("Yunxi");
  });

  it("指定 voiceURI 时直接使用该语音", () => {
    expect(pickVoice(VOICES, { gender: "female", voiceURI: "Microsoft Huihui - Chinese (Simplified, PRC)" })?.name).toContain("Huihui");
    // 指定的 voiceURI 不存在时回退到自动匹配
    expect(pickVoice(VOICES, { gender: "male", voiceURI: "not-exist" })?.name).toContain("Yunxi");
  });

  it("没有中文语音时返回 null，交给系统默认语音", () => {
    expect(pickVoice([fakeVoice("Google US English", "en-US")], { gender: "female" })).toBeNull();
    expect(pickVoice([], { gender: "male" })).toBeNull();
  });

  it("没有对应性别时回退到任意中文语音", () => {
    const onlyFemale = VOICES.filter((v) => /Xiaoxiao|Huihui|Tingting|Meijia/.test(v.name));
    expect(pickVoice(onlyFemale, { gender: "male" })?.lang.toLowerCase()).toContain("zh");
  });
});

describe("listChineseVoices", () => {
  it("只列出中文语音并附带性别识别结果", () => {
    const list = listChineseVoices(VOICES);
    expect(list.every((v) => v.lang.toLowerCase().startsWith("zh"))).toBe(true);
    expect(list.find((v) => v.name.includes("Xiaoxiao"))?.gender).toBe("female");
    expect(list.find((v) => v.name.includes("Yunxi"))?.gender).toBe("male");
  });
});