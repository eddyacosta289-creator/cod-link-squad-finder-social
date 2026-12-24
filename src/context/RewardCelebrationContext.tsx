import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CelebrationEvent,
  RewardCelebrationModal,
} from '../components/RewardCelebrationModal';

interface RewardCelebrationContextValue {
  enqueueCelebration: (event: CelebrationEvent) => void;
  clearCelebrationQueue: () => void;
  pendingCount: number;
}

const RewardCelebrationContext = createContext<RewardCelebrationContextValue>({
  enqueueCelebration: () => {},
  clearCelebrationQueue: () => {},
  pendingCount: 0,
});

const DEDUPE_TTL_MS = 12_000;

export const RewardCelebrationProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [animationQueue, setAnimationQueue] = useState<CelebrationEvent[]>([]);
  const recentIdsRef = useRef<Map<string, number>>(new Map());

  const enqueueCelebration = useCallback((event: CelebrationEvent) => {
    const now = Date.now();
    // Limpiar entradas antiguas del mapa de deduplicación
    for (const [key, ts] of recentIdsRef.current.entries()) {
      if (now - ts > DEDUPE_TTL_MS) {
        recentIdsRef.current.delete(key);
      }
    }

    if (event.id) {
      const seenAt = recentIdsRef.current.get(event.id);
      if (seenAt && now - seenAt <= DEDUPE_TTL_MS) {
        return;
      }
      recentIdsRef.current.set(event.id, now);
    }

    const normalized: CelebrationEvent = {
      ...event,
      id:
        event.id ||
        `${event.mode}-${now}-${Math.random().toString(36).slice(2, 7)}`,
    };

    setAnimationQueue((prev) => [...prev, normalized]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setAnimationQueue((prev) => prev.slice(1));
  }, []);

  const clearCelebrationQueue = useCallback(() => {
    setAnimationQueue([]);
  }, []);

  const value = useMemo<RewardCelebrationContextValue>(
    () => ({
      enqueueCelebration,
      clearCelebrationQueue,
      pendingCount: animationQueue.length,
    }),
    [enqueueCelebration, clearCelebrationQueue, animationQueue.length]
  );

  const activeEvent = animationQueue[0] ?? null;

  return (
    <RewardCelebrationContext.Provider value={value}>
      {children}
      {activeEvent && (
        <RewardCelebrationModal
          event={activeEvent}
          queueTotal={animationQueue.length}
          onDismiss={dismissCurrent}
        />
      )}
    </RewardCelebrationContext.Provider>
  );
};

export function useRewardCelebration(): RewardCelebrationContextValue {
  return useContext(RewardCelebrationContext);
}
