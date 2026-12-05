import { useState, useRef, useEffect, useCallback } from 'react';
import type React from 'react';

const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';
const DISMISS_DISTANCE_MAX_PX = 100;
const DISMISS_HEIGHT_RATIO = 0.28;
const DISMISS_VELOCITY_PX_PER_MS = 0.45;
const MIN_FLICK_DISTANCE_PX = 24;
const VELOCITY_STALE_MS = 100;
const SCROLL_DRAG_ACTIVATION_PX = 8;
const DISMISS_ANIMATION_MS = 260;

interface UseSwipeToDismissOptions {
  isOpen: boolean;
  onClose: () => void;
  panelRef: React.RefObject<HTMLDivElement | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;
}

interface DragTrackingState {
  active: boolean;
  startY: number;
  lastY: number;
  lastTime: number;
  velocity: number;
  pointerId: number | null;
}

const INITIAL_TRACKING: DragTrackingState = {
  active: false,
  startY: 0,
  lastY: 0,
  lastTime: 0,
  velocity: 0,
  pointerId: null,
};

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button, a, input, select, textarea, [role="button"]'));
}

function findTouchById(touches: TouchList, id: number): Touch | null {
  for (let i = 0; i < touches.length; i++) {
    if (touches[i].identifier === id) return touches[i];
  }
  return null;
}

export function useSwipeToDismiss({
  isOpen,
  onClose,
  panelRef,
  scrollRef,
}: UseSwipeToDismissOptions) {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);

  const trackingRef = useRef<DragTrackingState>({ ...INITIAL_TRACKING });
  const isDismissingRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const resetState = useCallback(() => {
    clearDismissTimer();
    trackingRef.current = { ...INITIAL_TRACKING };
    isDismissingRef.current = false;
    setDragOffset(0);
    setIsDragging(false);
    setIsDismissing(false);
  }, [clearDismissTimer]);

  useEffect(() => {
    if (!isOpen) {
      resetState();
    }
    return () => {
      clearDismissTimer();
    };
  }, [isOpen, resetState, clearDismissTimer]);

  // 画面回転・リサイズでデスクトップ幅へ遷移した際にドラッグ状態を解除する
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        resetState();
      }
    };
    mql.addEventListener('change', handleMediaChange);
    return () => {
      mql.removeEventListener('change', handleMediaChange);
    };
  }, [isOpen, resetState]);

  const finishDrag = useCallback((currentOffset: number, velocity: number, lastTime: number) => {
    trackingRef.current = { ...INITIAL_TRACKING };
    setIsDragging(false);

    const effectiveVelocity =
      performance.now() - lastTime > VELOCITY_STALE_MS ? 0 : velocity;
    const panelHeight = panelRef.current?.offsetHeight ?? 400;
    const distanceThreshold = Math.min(DISMISS_DISTANCE_MAX_PX, panelHeight * DISMISS_HEIGHT_RATIO);
    const shouldDismiss =
      currentOffset >= distanceThreshold ||
      (effectiveVelocity >= DISMISS_VELOCITY_PX_PER_MS && currentOffset >= MIN_FLICK_DISTANCE_PX);

    if (!shouldDismiss) {
      setDragOffset(0);
      return;
    }

    if (prefersReducedMotion()) {
      setDragOffset(0);
      onCloseRef.current();
      return;
    }

    isDismissingRef.current = true;
    setIsDismissing(true);
    clearDismissTimer();
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      onCloseRef.current();
    }, DISMISS_ANIMATION_MS);
  }, [panelRef, clearDismissTimer]);

  const cancelDrag = useCallback(() => {
    trackingRef.current = { ...INITIAL_TRACKING };
    setIsDragging(false);
    setDragOffset(0);
  }, []);

  const updateDragPosition = useCallback((clientY: number) => {
    const t = trackingRef.current;
    const now = performance.now();
    const dt = now - t.lastTime;
    if (dt > 0) {
      t.velocity = (clientY - t.lastY) / dt;
    }
    t.lastY = clientY;
    t.lastTime = now;

    setDragOffset(Math.max(0, clientY - t.startY));
  }, []);

  // ハンドル・ヘッダー領域用 Pointer Events（touch-action: none 前提）
  const onHandlePointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!isMobileViewport() || isDismissingRef.current || trackingRef.current.active) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isInteractiveElement(e.target)) return;

    const now = performance.now();
    trackingRef.current = {
      active: true,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: now,
      velocity: 0,
      pointerId: e.pointerId,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 合成イベント等でキャプチャ不可の場合は無視
    }
  }, []);

  const onHandlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const t = trackingRef.current;
    if (!t.active || t.pointerId !== e.pointerId) return;
    updateDragPosition(e.clientY);
  }, [updateDragPosition]);

  const onHandlePointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const t = trackingRef.current;
    if (!t.active || t.pointerId !== e.pointerId) return;
    const finalOffset = Math.max(0, e.clientY - t.startY);
    finishDrag(finalOffset, t.velocity, t.lastTime);
  }, [finishDrag]);

  const onHandlePointerCancel = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const t = trackingRef.current;
    if (!t.active || t.pointerId !== e.pointerId) return;
    cancelDrag();
  }, [cancelDrag]);

  // コンテンツ領域用 Touch Events（scrollTop === 0 かつ下スワイプ時のみ native scroll を抑止してシート追従）
  useEffect(() => {
    const el = scrollRef.current;
    if (!isOpen || !el) return;

    let activeTouchId: number | null = null;
    let touchStartY = 0;
    let touchStartX = 0;
    let startedAtTop = false;
    let isTouchDraggingSheet = false;
    let lockedToScroll = false;

    const resetTouchTracking = () => {
      activeTouchId = null;
      startedAtTop = false;
      isTouchDraggingSheet = false;
      lockedToScroll = false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (
        !isMobileViewport() ||
        isDismissingRef.current ||
        trackingRef.current.active ||
        activeTouchId !== null ||
        e.touches.length !== 1
      ) {
        return;
      }
      const touch = e.touches[0];
      activeTouchId = touch.identifier;
      touchStartY = touch.clientY;
      touchStartX = touch.clientX;
      startedAtTop = el.scrollTop <= 0;
      isTouchDraggingSheet = false;
      lockedToScroll = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (activeTouchId === null || !startedAtTop || lockedToScroll) return;
      const touch = findTouchById(e.touches, activeTouchId);
      if (!touch) return;

      const deltaY = touch.clientY - touchStartY;
      const deltaX = touch.clientX - touchStartX;

      if (!isTouchDraggingSheet) {
        if (deltaY < 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
          lockedToScroll = true;
          return;
        }
        if (deltaY < SCROLL_DRAG_ACTIVATION_PX || el.scrollTop > 0) {
          return;
        }

        isTouchDraggingSheet = true;
        const now = performance.now();
        trackingRef.current = {
          active: true,
          startY: touch.clientY,
          lastY: touch.clientY,
          lastTime: now,
          velocity: 0,
          pointerId: null,
        };
        setIsDragging(true);
      }

      if (e.cancelable) {
        e.preventDefault();
      }
      updateDragPosition(touch.clientY);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      const touch = findTouchById(e.changedTouches, activeTouchId);
      if (!touch) return;

      const wasDraggingSheet = isTouchDraggingSheet;
      resetTouchTracking();
      if (!wasDraggingSheet) return;

      const t = trackingRef.current;
      const finalOffset = Math.max(0, touch.clientY - t.startY);
      finishDrag(finalOffset, t.velocity, t.lastTime);
    };

    const handleTouchCancel = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      if (!findTouchById(e.changedTouches, activeTouchId)) return;

      const wasDraggingSheet = isTouchDraggingSheet;
      resetTouchTracking();
      if (!wasDraggingSheet) return;

      cancelDrag();
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [isOpen, scrollRef, updateDragPosition, finishDrag, cancelDrag]);

  const panelStyle: React.CSSProperties | undefined = isDismissing
    ? { transform: 'translate3d(0, 100%, 0)' }
    : dragOffset > 0
      ? { transform: `translate3d(0, ${dragOffset}px, 0)` }
      : undefined;

  return {
    isDragging,
    panelStyle,
    handleProps: {
      onPointerDown: onHandlePointerDown,
      onPointerMove: onHandlePointerMove,
      onPointerUp: onHandlePointerUp,
      onPointerCancel: onHandlePointerCancel,
    },
  };
}
