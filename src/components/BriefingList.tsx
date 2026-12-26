import type { KeyboardEvent } from "react";
import type { BriefingSummary, VoiceTone } from "../types";
import type { PlaybackStatus } from "../lib/speech";
import { estimateBriefingSec } from "../lib/speech";
import { formatDateCN, formatMonthDay, relativeDayLabel } from "../lib/text";
import { HeadphoneIcon, PauseIcon, PlayIcon, RefreshIcon } from "./Icons";

interface BriefingListProps {
  summaries: BriefingSummary[];
  selectedId: string | null;
  /** 播放器当前载入的早报 id（用于在对应行展示"暂停/继续"状态） */
  playingBriefingId: string | null;
  playerStatus: PlaybackStatus;
  rateSettings: { rate: number; tone: VoiceTone };
  busy: boolean;
  onSelect: (id: string) => void;
  onPlay: (summary: BriefingSummary) => void;
  onRefreshToday: () => void;
}

export function BriefingList({
  summaries,
  selectedId,
  playingBriefingId,
  playerStatus,
  rateSettings,
  busy,
  onSelect,
  onPlay,
  onRefreshToday,
}: BriefingListProps) {
  const onRowKeyDown = (event: KeyboardEvent<HTMLDivElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(id);
    }
  };

  return (
    <aside className="briefing-list" aria-label="早报列表">
      <div className="list-head">
        <div>
          <h2>每日早报</h2>
          <p className="muted">每天 05:00 自动汇总 · 每期 10 条</p>
        </div>
        <button
          type="button"
          className="ghost-btn"
          onClick={onRefreshToday}
          disabled={busy}
          title="生成或查看今日早报（当前为 Mock 数据）"
        >
          <RefreshIcon size={15} />
          <span>{busy ? "生成中…" : "今日早报"}</span>
        </button>
      </div>

      <ul className="briefing-rows">
        {summaries.map((s) => {
          const selected = s.id === selectedId;
          const loadedHere = s.id === playingBriefingId;
          const playingHere = loadedHere && playerStatus === "playing";
          const ctaLabel = playingHere
            ? "暂停"
            : loadedHere && playerStatus === "paused"
              ? "继续播放"
              : loadedHere && playerStatus === "ended"
                ? "重新播放"
                : "立即播放";
          const minutes = Math.max(1, Math.round(estimateBriefingSec(s.charCount, rateSettings) / 60));
          const rel = relativeDayLabel(s.date);
          return (
            <li key={s.id} className={`briefing-item${selected ? " is-selected" : ""}`}>
              <div
                className="briefing-row-main"
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                onClick={() => onSelect(s.id)}
                onKeyDown={(e) => onRowKeyDown(e, s.id)}
              >
                <div className="row-date">
                  {rel && <span className="row-today">{rel}</span>}
                  <span className="row-monthday">{formatMonthDay(s.date)}</span>
                  <span className="row-weekday">{formatDateCN(s.date).split(" ")[1]}</span>
                </div>
                <h3 className="row-title">{s.title}</h3>
                <p className="row-summary">{s.summary}</p>
                <div className="row-meta">
                  <span>{s.itemCount} 条简报</span>
                  <span className="dot">·</span>
                  <span>约 {minutes} 分钟</span>
                  {s.isMock && <span className="tag-mock">Mock</span>}
                </div>
              </div>

              <button
                type="button"
                className={`play-cta${playingHere ? " is-playing" : ""}`}
                onClick={() => onPlay(s)}
                title={playingHere ? "暂停播报" : loadedHere ? "继续播报本期早报" : "立即播放本期早报"}
                aria-label={playingHere ? `暂停播放：${s.title}` : `立即播放：${s.title}`}
              >
                {playingHere ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
                <span>{ctaLabel}</span>
              </button>

              {loadedHere && (playingHere || playerStatus === "paused") && (
                <span className="row-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {summaries.length === 0 && (
        <div className="list-empty">
          <HeadphoneIcon size={22} />
          <p>还没有早报数据，点击右上角“今日早报”生成一期 Mock 示例。</p>
        </div>
      )}
    </aside>
  );
}