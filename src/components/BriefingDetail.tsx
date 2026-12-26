import { useEffect, type ReactNode } from "react";
import type { Briefing, NewsItem } from "../types";
import type { PlayerSnapshot, ScriptSegment } from "../lib/speech";
import { formatDateFullCN, formatDuration, relativeDayLabel } from "../lib/text";
import { PauseIcon, PlayIcon } from "./Icons";

interface BriefingDetailProps {
  briefing: Briefing | null;
  loading: boolean;
  /** 播放器快照；只有 snapshot.briefingId === briefing.id 时才做逐句高亮 */
  snapshot: PlayerSnapshot;
  script: readonly ScriptSegment[];
  estimatedSec: number;
  voiceSummary: string;
  onPlayAll: () => void;
  onPause: () => void;
  onPlayItem: (index: number) => void;
}

export function BriefingDetail({
  briefing,
  loading,
  snapshot,
  script,
  estimatedSec,
  voiceSummary,
  onPlayAll,
  onPause,
  onPlayItem,
}: BriefingDetailProps) {
  const briefingId = briefing?.id ?? null;
  const loadedHere = briefingId !== null && snapshot.briefingId === briefingId;
  const activeIndex = loadedHere ? snapshot.activeItemIndex : -1;
  const activeStatus = snapshot.status;

  // 播报推进到新的条目时，把当前条目滚动到可视区域
  useEffect(() => {
    if (briefingId === null || activeIndex < 0 || activeStatus !== "playing") return;
    const el = document.getElementById(`news-card-${briefingId}-${activeIndex}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [briefingId, activeIndex, activeStatus]);

  if (!briefing) {
    return (
      <main className="detail-pane">
        <div className="detail-empty">
          <p>{loading ? "正在加载早报…" : "请从左侧选择一期早报"}</p>
        </div>
      </main>
    );
  }

  const playingHere = loadedHere && snapshot.status === "playing";
  const rel = relativeDayLabel(briefing.date);

  return (
    <main className="detail-pane">
      <div className="detail-scroll">
        <header className="detail-head">
          <div className="detail-date">
            {rel && <span className="detail-date-today">{rel}</span>}
            <span>{formatDateFullCN(briefing.date)}</span>
          </div>
          <h2 className="detail-title">{briefing.title}</h2>
          <p className="detail-summary">{briefing.summary}</p>
          <div className="detail-meta">
            <span className="chip">{briefing.items.length} 条简报</span>
            <span className="chip">约 {formatDuration(estimatedSec)}</span>
            <span className="chip">音色 · {voiceSummary}</span>
            {briefing.isMock && <span className="chip chip-mock">Mock 示例数据</span>}
          </div>
          <div className="detail-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={playingHere ? onPause : onPlayAll}
            >
              {playingHere ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
              <span>
                {playingHere ? "暂停播报" : loadedHere && snapshot.status === "paused" ? "继续播报" : "立即播放"}
              </span>
            </button>
            <span className="detail-actions-hint">空格 播放/暂停 · ← → 回退/前进 15 秒</span>
          </div>
        </header>

        <ol className="news-list">
          {briefing.items.map((item, index) => {
            const itemIndex = index;
            const activeHere = loadedHere && snapshot.activeItemIndex === itemIndex;
            const doneHere = loadedHere && snapshot.activeItemIndex > itemIndex;
            const activeSeg = loadedHere ? script[snapshot.activeSegmentIndex] : undefined;
            const titleSpeaking = activeHere && activeSeg?.itemIndex === itemIndex && activeSeg.kind === "title";
            const isPlayingThis = activeHere && playingHere;

            return (
              <li
                key={item.id}
                id={`news-card-${briefing.id}-${itemIndex}`}
                className={`news-card${activeHere ? " is-active" : ""}${isPlayingThis ? " is-speaking" : ""}${doneHere ? " is-done" : ""}`}
              >
                <div className="news-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="news-body">
                  <div className="news-top">
                    <span className="cat-pill" data-cat={item.category}>
                      {item.category}
                    </span>
                    <span className="news-source">
                      {item.source}
                      {item.publishedAt ? ` · ${item.publishedAt}` : ""}
                    </span>
                    {isPlayingThis && <span className="speaking-flag">正在播报</span>}
                  </div>
                  <h3 className={`news-title${titleSpeaking ? " is-speaking" : ""}`}>{item.title}</h3>
                  <p className="news-content">
                    <ContentWithHighlight
                      item={item}
                      itemIndex={itemIndex}
                      active={activeHere}
                      activeSegIndex={snapshot.activeSegmentIndex}
                      script={script}
                    />
                  </p>
                  {item.tags.length > 0 && (
                    <div className="news-tags">
                      {item.tags.map((tag) => (
                        <span key={tag} className="news-tag">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="item-play-btn"
                  onClick={() => (isPlayingThis ? onPause() : onPlayItem(itemIndex))}
                  title={isPlayingThis ? "暂停播报" : `从第 ${itemIndex + 1} 条开始播报`}
                  aria-label={isPlayingThis ? "暂停播报" : `播报第 ${itemIndex + 1} 条`}
                >
                  {isPlayingThis ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
                </button>
              </li>
            );
          })}
        </ol>

        <footer className="detail-foot">
          <span>— 本期早报完 · 共 {briefing.items.length} 条 —</span>
        </footer>
      </div>
    </main>
  );
}

interface ContentProps {
  item: NewsItem;
  itemIndex: number;
  active: boolean;
  activeSegIndex: number;
  script: readonly ScriptSegment[];
}

/** 渲染条目正文；当该条正在播报时，把当前朗读到的句子用 <mark> 高亮 */
function ContentWithHighlight({ item, itemIndex, active, activeSegIndex, script }: ContentProps) {
  if (!active) return <>{item.content}</>;

  const parts: ReactNode[] = [];
  let pos = 0;
  script.forEach((seg, index) => {
    if (seg.itemIndex !== itemIndex || seg.kind !== "content") return;
    const start = seg.contentStart ?? pos;
    const end = seg.contentEnd ?? start + seg.text.length;
    if (start > pos) {
      parts.push(<span key={`gap-${pos}`}>{item.content.slice(pos, start)}</span>);
    }
    if (index === activeSegIndex) {
      parts.push(
        <mark key={`cur-${start}`} className="spoken-mark">
          {item.content.slice(start, end)}
        </mark>,
      );
    } else {
      parts.push(<span key={`seg-${start}`}>{item.content.slice(start, end)}</span>);
    }
    pos = Math.max(pos, end);
  });
  if (pos < item.content.length) {
    parts.push(<span key={`tail-${pos}`}>{item.content.slice(pos)}</span>);
  }
  return <>{parts}</>;
}