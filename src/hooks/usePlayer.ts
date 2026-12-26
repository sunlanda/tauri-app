import { useEffect, useRef, useSyncExternalStore } from "react";
import { BriefingPlayer } from "../lib/speech";
import { createWebSpeechBackend } from "../lib/webSpeech";

/** 在 React 组件中持有全局唯一的播报控制器，并订阅其状态快照 */
export function usePlayer() {
  const playerRef = useRef<BriefingPlayer | null>(null);
  if (playerRef.current === null) {
    playerRef.current = new BriefingPlayer(createWebSpeechBackend());
  }
  const player = playerRef.current;
  const snapshot = useSyncExternalStore(player.subscribe, player.getSnapshot);

  useEffect(() => {
    return () => {
      player.dispose();
    };
  }, [player]);

  return { player, snapshot };
}