import { useEffect, useState } from "react";
import { VOICE_TONE_LIST } from "../types";
import type { AppSettings } from "../types";
import { listChineseVoices } from "../lib/voices";
import type { VoiceOption } from "../lib/voices";
import { ArrowLeftIcon, CheckIcon, PlayIcon } from "./Icons";

interface SettingsPageProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onPreview: () => void;
  onBack: () => void;
  error: string | null;
  supported: boolean;
}

function readChineseVoices(): VoiceOption[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    return listChineseVoices(window.speechSynthesis.getVoices());
  } catch {
    return [];
  }
}

/** 监听系统语音列表（Chromium 的语音列表异步加载，就绪时触发 voiceschanged） */
function useChineseVoices(): VoiceOption[] {
  const [voices, setVoices] = useState<VoiceOption[]>(readChineseVoices);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const update = () => setVoices(listChineseVoices(synth.getVoices()));
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, []);
  return voices;
}

const GENDER_LABEL = { female: "女声", male: "男声" } as const;

export function SettingsPage({ settings, onChange, onPreview, onBack, error, supported }: SettingsPageProps) {
  const voices = useChineseVoices();

  return (
    <div className="settings-page">
      <div className="settings-inner">
        <header className="settings-head">
          <button type="button" className="ghost-btn" onClick={onBack}>
            <ArrowLeftIcon size={16} />
            <span>返回早报</span>
          </button>
          <div>
            <h2>播报与数据设置</h2>
            <p className="muted">修改后立即生效并自动保存</p>
          </div>
        </header>

        <section className="settings-card">
          <div className="card-title-row">
            <h3>声音</h3>
            {!supported && <span className="warn-chip">当前环境不支持 Web Speech，语音无法播放</span>}
          </div>

          <div className="field">
            <label className="field-label">音色性别</label>
            <div className="segmented" role="group" aria-label="音色性别">
              {(["female", "male"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={settings.voiceGender === g ? "active" : ""}
                  onClick={() => onChange({ voiceGender: g })}
                >
                  {settings.voiceGender === g && <CheckIcon size={15} />}
                  <span>{GENDER_LABEL[g]}</span>
                </button>
              ))}
            </div>
            <p className="hint">系统没有对应性别的中文语音时，会自动回退到可用的中文语音。</p>
          </div>

          <div className="field">
            <label className="field-label">播报语气</label>
            <div className="tone-grid">
              {VOICE_TONE_LIST.map((tone) => {
                const active = settings.voiceTone === tone.id;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    className={`tone-card${active ? " active" : ""}`}
                    onClick={() => onChange({ voiceTone: tone.id })}
                  >
                    <span className="tone-name">{tone.label}</span>
                    <span className="tone-desc">{tone.description}</span>
                    <span className="tone-fx">
                      语速 ×{tone.rateMul.toFixed(2)} · 音高 ×{tone.pitch.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="hint">Web Speech 没有独立的“语气”参数：这里把语气映射为语速与音高的组合，让不同语气听起来有明显区别。</p>
          </div>

          <div className="field-grid">
            <div className="field">
              <label className="field-label" htmlFor="rate-range">
                语速 <span className="field-value">{settings.rate.toFixed(2)}x</span>
              </label>
              <input
                id="rate-range"
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                value={settings.rate}
                onChange={(e) => onChange({ rate: Number(e.target.value) })}
              />
              <div className="range-scale">
                <span>0.75x 慢</span>
                <span>1.5x 快</span>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="volume-range">
                音量 <span className="field-value">{Math.round(settings.volume * 100)}%</span>
              </label>
              <input
                id="volume-range"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => onChange({ volume: Number(e.target.value) })}
              />
              <div className="range-scale">
                <span>静音</span>
                <span>最大</span>
              </div>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="voice-select">
              指定系统语音
            </label>
            <select
              id="voice-select"
              className="select-input"
              value={settings.voiceURI}
              onChange={(e) => onChange({ voiceURI: e.target.value })}
            >
              <option value="">自动匹配（按性别择优）</option>
              {voices.map((v) => (
                <option key={v.uri} value={v.uri}>
                  {v.name}（{v.lang}
                  {v.gender ? ` · ${v.gender === "female" ? "女声" : "男声"}` : ""}
                  {v.localService ? "" : " · 在线"}）
                </option>
              ))}
            </select>
            <p className="hint">
              检测到 {voices.length} 个中文语音{voices.length === 0 ? "（系统语音列表可能尚未加载完成）" : ""}。
              列表来自系统语音合成引擎；Windows 上的 Edge 自然语音效果更好。
            </p>
          </div>

          <div className="field inline-field">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={settings.autoAdvance}
                onChange={(e) => onChange({ autoAdvance: e.target.checked })}
              />
              <span>一条播完后自动播下一条（关闭后每播完一条会暂停）</span>
            </label>
          </div>

          <div className="settings-actions">
            <button type="button" className="primary-btn" onClick={onPreview}>
              <PlayIcon size={15} />
              <span>试听当前音色</span>
            </button>
            <span className="hint">试听会暂停正在进行的播报，之后可在底部播放条继续。</span>
            {error && <span className="error-text">{error}</span>}
          </div>
        </section>

        <section className="settings-card">
          <h3>数据与更新</h3>
          <div className="field">
            <label className="field-label">数据源</label>
            <div className="segmented" role="group" aria-label="数据源">
              <button
                type="button"
                className={settings.dataSource === "local" ? "active" : ""}
                onClick={() => onChange({ dataSource: "local" })}
              >
                {settings.dataSource === "local" && <CheckIcon size={15} />}
                <span>本地 SQLite</span>
              </button>
              <button
                type="button"
                className={settings.dataSource === "cloud" ? "active" : ""}
                onClick={() => onChange({ dataSource: "cloud" })}
              >
                {settings.dataSource === "cloud" && <CheckIcon size={15} />}
                <span>云端 API（预留）</span>
              </button>
            </div>
            <p className="hint">
              当前版本的读写都落在本机 SQLite（浏览器调试时回退为 localStorage）。选择“云端 API”仅保存配置，阶段二接入同步逻辑后生效。
            </p>
          </div>

          <div className="field-grid">
            <div className="field">
              <label className="field-label" htmlFor="cloud-api">
                云端 API 地址
              </label>
              <input
                id="cloud-api"
                type="url"
                className="text-input"
                placeholder="https://api.example.com/briefings"
                value={settings.cloudApiBase}
                onChange={(e) => onChange({ cloudApiBase: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="crawl-time">
                每日抓取时间
              </label>
              <input
                id="crawl-time"
                type="time"
                className="text-input"
                value={settings.crawlTime}
                onChange={(e) => onChange({ crawlTime: e.target.value || "05:00" })}
              />
            </div>
          </div>
          <p className="hint">
            正式版会在每天 {settings.crawlTime} 自动抓取国内外科技资讯（AI / 大模型 / 国内科技），去重后由大模型归纳为 10 条简报。
            当前版本使用本地 Mock 数据演示完整链路，爬虫接入点预留在 <code>src-tauri/src/crawler.rs</code>。
          </p>
        </section>

        <section className="settings-card roadmap-card">
          <h3>当前版本进度</h3>
          <ul className="roadmap-list">
            <li className="done">本地 SQLite 存储早报、条目与设置</li>
            <li className="done">每天 10 条简报的列表与详情（Mock 数据）</li>
            <li className="done">人声播讲：上一条 / 下一条 / 回退 15 秒 / 前进 15 秒 / 暂停</li>
            <li className="done">音色性别、语气、语速、音量设置与试听</li>
            <li>每日 05:00 自动抓取 + 大模型汇总（阶段二，预留接口）</li>
            <li>云端数据库 / API 同步（阶段二，预留配置）</li>
          </ul>
        </section>
      </div>
    </div>
  );
}