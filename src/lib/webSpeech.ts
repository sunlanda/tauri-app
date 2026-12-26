/** 基于浏览器 Web Speech API（speechSynthesis）的语音引擎实现。 */
import type { SpeechBackend, SpeakRequest } from "./speech";
import { pickVoice } from "./voices";

/**
 * 说明：Tauri 在 Windows 上使用 WebView2（Chromium）、macOS 上使用 WKWebView，
 * 两者都实现了 window.speechSynthesis，可以直接调用系统语音合成引擎：
 *  - Windows/Edge：Microsoft Xiaoxiao（女声）、Yunxi（男声）等在线自然语音；
 *  - macOS：Tingting（女声）等系统语音。
 * 后续若要换成云端 TTS（如火山引擎、Azure TTS），只需实现同样的 SpeechBackend 接口并替换注入即可。
 */
export function createWebSpeechBackend(): SpeechBackend {
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  const supported = !!synth && typeof SpeechSynthesisUtterance !== "undefined";

  let cachedVoices: SpeechSynthesisVoice[] = [];
  let pending: ReturnType<typeof setTimeout> | null = null;

  const refreshVoices = () => {
    if (!synth) return;
    try {
      cachedVoices = synth.getVoices();
    } catch {
      cachedVoices = [];
    }
  };

  if (synth) {
    refreshVoices();
    // Chromium 的语音列表是异步加载的，就绪后会触发 voiceschanged
    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", refreshVoices);
    }
  }

  return {
    supported,

    speak(req: SpeakRequest) {
      if (!synth) {
        req.onError?.("unsupported");
        return;
      }
      if (pending !== null) {
        clearTimeout(pending);
        pending = null;
      }
      refreshVoices();
      const voice = pickVoice(cachedVoices, { gender: req.gender, voiceURI: req.voiceURI });
      const utterance = new SpeechSynthesisUtterance(req.text);
      utterance.lang = "zh-CN";
      utterance.rate = req.rate;
      utterance.pitch = req.pitch;
      utterance.volume = req.volume;
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || "zh-CN";
      }
      utterance.onstart = () => req.onStart?.();
      utterance.onend = () => req.onEnd?.();
      utterance.onerror = (event) => req.onError?.(event.error || "unknown");
      utterance.onboundary = (event) => {
        if (typeof event.charIndex === "number") req.onBoundary?.(event.charIndex);
      };

      // Chromium 在 cancel() 后立即 speak() 偶发静默失败，延迟一小段时间再入队
      pending = setTimeout(() => {
        pending = null;
        try {
          synth.speak(utterance);
        } catch (err) {
          req.onError?.(err instanceof Error ? err.message : String(err));
        }
      }, 40);
    },

    cancel() {
      if (pending !== null) {
        clearTimeout(pending);
        pending = null;
      }
      if (synth) {
        try {
          synth.cancel();
        } catch {
          /* ignore */
        }
      }
    },
  };
}