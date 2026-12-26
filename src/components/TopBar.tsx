import { formatDateCN, todayString } from "../lib/text";
import { SunriseIcon } from "./Icons";

export type AppView = "home" | "settings";

interface TopBarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  isTauri: boolean;
}

export function TopBar({ view, onNavigate, isTauri }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <SunriseIcon size={26} />
        </span>
        <div className="brand-text">
          <strong>晨读</strong>
          <span>AI 科技早报</span>
        </div>
      </div>

      <nav className="topnav" aria-label="主导航">
        <button
          type="button"
          className={view === "home" ? "active" : ""}
          onClick={() => onNavigate("home")}
        >
          早报
        </button>
        <button
          type="button"
          className={view === "settings" ? "active" : ""}
          onClick={() => onNavigate("settings")}
        >
          设置
        </button>
      </nav>

      <div className="topbar-meta">
        <span className="today-chip">{formatDateCN(todayString())}</span>
        <span className="data-chip" title={isTauri ? "数据保存在本机 SQLite 数据库" : "浏览器调试模式：数据保存在 localStorage"}>
          {isTauri ? "本地 SQLite" : "浏览器调试"}
        </span>
      </div>
    </header>
  );
}