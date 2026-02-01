
import { useState, useCallback, useEffect } from 'react';

export interface HistoryResult<T> {
  state: T;
  setState: (value: T | ((prev: T) => T), commitToHistory?: boolean) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  history: T[]; // Optional access to full history
}

export function useHistory<T>(initialState: T | (() => T)): HistoryResult<T> {
  const [history, setHistory] = useState<T[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [state, setStateInternal] = useState<T>(initialState);

  // Initial history save
  useEffect(() => {
    if (history.length === 0) {
       // We accept that initialState might be a function, but useState handles that for 'state'.
       // For history, we need the resolved value. 
       // Since 'state' is already resolved by useState, we can rely on it if we wait a tick or just init with it.
       // But to be safe with lazy init:
       setStateInternal(current => {
           setHistory([current]);
           setHistoryIndex(0);
           return current;
       });
    }
  }, []);

  const saveToHistory = useCallback((newState: T) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(newState);
      if (newHistory.length > 20) newHistory.shift(); // Limit history depth
      return newHistory;
    });
    setHistoryIndex(prev => {
        const next = Math.min(prev + 1, 19); 
        // Adjust index if we shifted
        // If length was 20 and we pushed, we shift, so index stays same effectively relative to head? 
        // simpler: logic in App.tsx was:
        // if (newHistory.length > 20) newHistory.shift();
        // setHistoryIndex(prev => Math.min(prev + 1, 19));
        // If we have 20 items (indexes 0-19), and we push one, we have 21. We shift one. New length 20. 
        // New item is at 19.
        return prev + 1 >= 20 ? 19 : prev + 1; 
    });
  }, [historyIndex]);

  const setState = useCallback((value: T | ((prev: T) => T), commitToHistory = false) => {
    setStateInternal(prev => {
      const newState = typeof value === 'function' ? (value as (prev: T) => T)(prev) : value;
      if (commitToHistory) {
        // Defer history update to avoid side-effects during render phase if called appropriately
        // But setStateInternal is usually event driven.
        setTimeout(() => {
           saveToHistory(newState);
        }, 0);
      }
      return newState;
    });
  }, [saveToHistory]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setStateInternal(history[prevIndex]);
      setHistoryIndex(prevIndex);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setStateInternal(history[nextIndex]);
      setHistoryIndex(nextIndex);
    }
  }, [history, historyIndex]);

  return {
    state,
    setState,
    undo,
    redo,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    history
  };
}
