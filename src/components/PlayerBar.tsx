import type { CSSProperties } from "react";
import type { NewsItem } from "../types";
import type { PlayerSnapshot } from "../lib/speech";
import { formatDuration } from "../lib/text";
import { Back15Icon, Forward15Icon, NextIcon, PauseIcon, PlayIcon, PrevIcon, SettingsIcon } from "./Icons";

export interface NowPlaying {
  briefingId: string;
  title: string;
  items: NewsItem[];
}

interface PlayerBarProps {
  snapshot: PlayerSnapshot;
  nowPlaying: NowPlaying | null;
  voiceSummary: string;
  onToggle: () => void;
  onSeekBy: (deltaSec: number) => void;
  onSeekChars: (chars: number) => void;
  onPrevItem: () => void;
  onNextItem: () => void;
  onOpenSettings: () => void;
}

const STATUS_TEXT: Record<PlayerSnapshot["status"], string> = {
  idle: "待播放",
  playing: "正在播报",
  paused: "已暂停",
  ended: "已播完",
};

export function PlayerBar({
  snapshot,
  nowPlaying,
  voiceSummary,
  onToggle,
  onSeekBy,
  onSeekChars,
  onPrevItem,
  onNextItem,
  onOpenSettings,
}: PlayerBarProps) {
  const loaded = nowPlaying !== null && snapshot.totalChars > 0;
  const activeItem = loaded ? nowPlaying.items[snapshot.activeItemIndex] : undefined;
  const playing = snapshot.status === "playing";
  const pct = snapshot.totalChars > 0 ? Math.min(100, (snapshot.cursorChars / snapshot.totalChars) * 100) : 0;
  const atLastItem = snapshot.activeItemIndex >= snapshot.itemCount - 1;

  return (
    <footer className={`player-bar${playing ? " is-playing" : ""}`} aria-label="播报控制条">
      <div className="player-info">
        <div className="player-status-line">
          <span className={`status-dot status-${snapshot.status}`} />
          <span className="player-status-text">{STATUS_TEXT[snapshot.status]}</span>
          {loaded && (
            <span className="player-counter">
              第 {Math.max(1, snapshot.activeItemIndex + 1)} / {snapshot.itemCount} 条
            </span>
          )}
        </div>
        <div className="player-title" title={activeItem?.title ?? nowPlaying?.title ?? ""}>
          {activeItem?.title ?? nowPlaying?.title ?? "点击任意早报右侧的「立即播放」开始收听"}
        </div>
        {snapshot.error && <div className="player-error">{snapshot.error}</div>}
      </div>

      <div className="player-center">
        <div className="player-controls">
          <button
            type="button"
            className="ctrl-btn ctrl-text"
            onClick={onPrevItem}
            disabled={!loaded}
            title="上一条（当前条已播 2.5 秒以上会先回到本条开头）"
          >
            <PrevIcon size={17} />
            <span>上一条</span>
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => onSeekBy(-15)}
            disabled={!loaded}
            title="回退 15 秒"
            aria-label="回退 15 秒"
          >
            <Back15Icon size={24} />
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-main"
            onClick={onToggle}
            disabled={!loaded}
            title={playing ? "暂停" : "播放"}
            aria-label={playing ? "暂停" : "播放"}
          >
            {playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => onSeekBy(15)}
            disabled={!loaded}
            title="前进 15 秒"
            aria-label="前进 15 秒"
          >
            <Forward15Icon size={24} />
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-text"
            onClick={onNextItem}
            disabled={!loaded || atLastItem}
            title="下一条新闻"
          >
            <span>下一条</span>
            <NextIcon size={17} />
          </button>
        </div>

        <div className="player-progress">
          <span className="time-label">{formatDuration(snapshot.positionSec)}</span>
          <input
            type="range"
            className="progress-range"
            min={0}
            max={Math.max(1, snapshot.totalChars)}
            step={1}
            value={Math.round(snapshot.cursorChars)}
            disabled={!loaded}
            onChange={(e) => onSeekChars(Number(e.target.value))}
            style={{ "--pct": `${pct}%` } as CSSProperties}
            aria-label="播报进度"
          />
          <span className="time-label">{formatDuration(snapshot.durationSec)}</span>
        </div>
      </div>

      <div className="player-side">
        <span className="voice-chip" title="当前播报音色">
          {voiceSummary}
        </span>
        <button type="button" className="icon-btn" onClick={onOpenSettings} title="播报设置" aria-label="打开播报设置">
          <SettingsIcon size={18} />
        </button>
      </div>
    </footer>
  );
}