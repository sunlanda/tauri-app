import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "./components/TopBar";
import type { AppView } from "./components/TopBar";
import { BriefingList } from "./components/BriefingList";
import { BriefingDetail } from "./components/BriefingDetail";
import { PlayerBar } from "./components/PlayerBar";
import type { NowPlaying } from "./components/PlayerBar";
import { SettingsPage } from "./components/SettingsPage";
import { usePlayer } from "./hooks/usePlayer";
import { DEFAULT_SETTINGS, VOICE_TONES } from "./types";
import type { AppSettings, Briefing, BriefingSummary } from "./types";
import {
  ensureSeeded,
  generateTodayBriefing,
  getBriefing,
  getSettings,
  isTauriRuntime,
  listBriefings,
  saveSettings,
} from "./lib/store";
import { estimateBriefingSec, toSpeechSettings } from "./lib/speech";
import type { ScriptSegment } from "./lib/speech";

const PREVIEW_TEXT =
  "早上好，这里是今天的 AI 科技早报。第一条，大模型领域的新进展：推理模型集体转向慢思考，长任务准确率成为新的赛点。";

/** 粗略估算一期早报的播报字数（与 Rust / localStorage 的 charCount 口径保持一致） */
function countBriefingChars(briefing: Briefing): number {
  let chars = 0;
  for (const item of briefing.items) {
    chars += item.title.length + item.content.length + item.category.length + 6;
  }
  return chars;
}

export default function App() {
  const { player, snapshot } = usePlayer();
  const [view, setView] = useState<AppView>("home");
  const [summaries, setSummaries] = useState<BriefingSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Briefing | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cacheRef = useRef(new Map<string, Briefing>());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 启动：初始化数据（首次写入 Mock 种子）→ 读取列表与设置
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await ensureSeeded();
        const [list, saved] = await Promise.all([listBriefings(), getSettings()]);
        if (cancelled) return;
        setSummaries(list);
        setSettings(saved);
        player.setSettings(toSpeechSettings(saved));
        if (list.length > 0) setSelectedId(list[0].id);
      } catch (err) {
        console.error("初始化早报数据失败", err);
        showToast(`初始化数据失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [player, showToast]);

  // 选中某期早报 → 加载详情（优先使用缓存）
  useEffect(() => {
    if (selectedId === null) {
      setDetail(null);
      return;
    }
    const cached = cacheRef.current.get(selectedId);
    if (cached) {
      setDetail(cached);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    getBriefing(selectedId)
      .then((briefing) => {
        if (cancelled) return;
        if (briefing) {
          cacheRef.current.set(briefing.id, briefing);
          setDetail(briefing);
        } else {
          setDetail(null);
        }
      })
      .catch((err) => {
        console.error("加载早报详情失败", err);
        showToast(`加载早报失败：${err instanceof Error ? err.message : String(err)}`);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, showToast]);

  const loadFullBriefing = useCallback(async (id: string): Promise<Briefing | null> => {
    const cached = cacheRef.current.get(id);
    if (cached) return cached;
    const briefing = await getBriefing(id);
    if (briefing) cacheRef.current.set(briefing.id, briefing);
    return briefing;
  }, []);

  /** 载入并立即从头播报一期早报 */
  const startPlayFromStart = useCallback(
    (briefing: Briefing) => {
      setNowPlaying({ briefingId: briefing.id, title: briefing.title, items: briefing.items });
      player.load(briefing.id, briefing.items);
      player.play();
    },
    [player],
  );

  /** 左侧列表行右侧的「立即播放 / 暂停 / 继续」按钮 */
  const handlePlaySummary = useCallback(
    async (summary: BriefingSummary) => {
      if (snapshot.briefingId === summary.id) {
        if (snapshot.status === "playing") {
          player.pause();
        } else {
          // paused / idle → 续播；ended → play() 会自动从头开始
          player.play();
        }
        return;
      }
      try {
        const briefing = await loadFullBriefing(summary.id);
        if (!briefing) {
          showToast("没有找到这期早报的内容");
          return;
        }
        if (selectedId !== summary.id) setSelectedId(summary.id);
        startPlayFromStart(briefing);
      } catch (err) {
        console.error("播放早报失败", err);
        showToast(`播放失败：${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [snapshot.briefingId, snapshot.status, player, loadFullBriefing, selectedId, startPlayFromStart, showToast],
  );

  /** 详情页头部的「立即播放 / 暂停 / 继续」 */
  const handlePlayAll = useCallback(() => {
    if (!detail) return;
    if (snapshot.briefingId === detail.id) {
      if (snapshot.status === "playing") player.pause();
      else player.play();
      return;
    }
    startPlayFromStart(detail);
  }, [detail, snapshot.briefingId, snapshot.status, player, startPlayFromStart]);

  const handlePause = useCallback(() => {
    player.pause();
  }, [player]);

  /** 点击某条新闻：载入当前早报并从该条开始播报 */
  const handlePlayItem = useCallback(
    (index: number) => {
      if (!detail) return;
      if (snapshot.briefingId !== detail.id) {
        setNowPlaying({ briefingId: detail.id, title: detail.title, items: detail.items });
        player.load(detail.id, detail.items);
      }
      player.jumpToItem(index, true);
    },
    [detail, snapshot.briefingId, player],
  );

  /** 生成/刷新今日早报（Mock 数据）；已存在则直接定位过去 */
  const handleRefreshToday = useCallback(async () => {
    setBusy(true);
    try {
      const { created, briefing } = await generateTodayBriefing();
      const list = await listBriefings();
      cacheRef.current.set(briefing.id, briefing);
      setSummaries(list);
      setSelectedId(briefing.id);
      setDetail(briefing);
      showToast(created ? "已生成今日早报（Mock 示例数据）" : "今日早报已是最新");
    } catch (err) {
      console.error("生成今日早报失败", err);
      showToast(`生成今日早报失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }, [showToast]);

  const handleSettingsChange = useCallback(
    (patch: Partial<AppSettings>) => {
      const next: AppSettings = { ...settings, ...patch };
      setSettings(next);
      player.setSettings(toSpeechSettings(next));
      saveSettings(next).catch((err) => {
        console.error("保存设置失败", err);
        showToast("设置保存失败，请稍后重试");
      });
    },
    [settings, player, showToast],
  );

  const handlePreview = useCallback(() => {
    player.preview(PREVIEW_TEXT);
  }, [player]);

  // 键盘快捷键：空格 播放/暂停，← / → 回退/前进 15 秒（输入控件聚焦时不拦截）
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName)) return;
      if (target?.isContentEditable) return;
      if (event.code === "Space") {
        event.preventDefault();
        player.toggle();
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        player.seekBySec(-15);
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        player.seekBySec(15);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [player]);

  const voiceSummary = useMemo(() => {
    const gender = settings.voiceGender === "female" ? "女声" : "男声";
    return `${gender} · ${VOICE_TONES[settings.voiceTone].label} · ${settings.rate.toFixed(2)}x`;
  }, [settings.voiceGender, settings.voiceTone, settings.rate]);

  const detailEstimatedSec = useMemo(() => {
    if (!detail) return 0;
    return estimateBriefingSec(countBriefingChars(detail), {
      rate: settings.rate,
      tone: settings.voiceTone,
    });
  }, [detail, settings.rate, settings.voiceTone]);

  const script: readonly ScriptSegment[] = player.script;

  return (
    <div className="app">
      <TopBar view={view} onNavigate={setView} isTauri={isTauriRuntime()} />

      <div className="app-body">
        {view === "home" ? (
          <div className="home-grid">
            <BriefingList
              summaries={summaries}
              selectedId={selectedId}
              playingBriefingId={snapshot.briefingId}
              playerStatus={snapshot.status}
              rateSettings={{ rate: settings.rate, tone: settings.voiceTone }}
              busy={busy}
              onSelect={setSelectedId}
              onPlay={handlePlaySummary}
              onRefreshToday={handleRefreshToday}
            />
            <BriefingDetail
              briefing={detail}
              loading={loadingDetail || !ready}
              snapshot={snapshot}
              script={script}
              estimatedSec={detailEstimatedSec}
              voiceSummary={voiceSummary}
              onPlayAll={handlePlayAll}
              onPause={handlePause}
              onPlayItem={handlePlayItem}
            />
          </div>
        ) : (
          <SettingsPage
            settings={settings}
            onChange={handleSettingsChange}
            onPreview={handlePreview}
            onBack={() => setView("home")}
            error={snapshot.error}
            supported={player.isSupported}
          />
        )}
      </div>

      <PlayerBar
        snapshot={snapshot}
        nowPlaying={nowPlaying}
        voiceSummary={voiceSummary}
        onToggle={() => player.toggle()}
        onSeekBy={(delta) => player.seekBySec(delta)}
        onSeekChars={(chars) => player.seekToChars(chars)}
        onPrevItem={() => player.prevItem()}
        onNextItem={() => player.nextItem()}
        onOpenSettings={() => setView("settings")}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}