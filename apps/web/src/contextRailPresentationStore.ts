/**
 * Presentation-only Context Rail controls. Pin/hide never feed the agent.
 */
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { create } from "zustand";

export interface ContextRailPresentation {
  pinnedVisualPath: string | null;
  hideVisual: boolean;
  viewingStateId: string | null;
}

interface ContextRailPresentationStore {
  byThreadKey: Record<string, ContextRailPresentation>;
  pinVisual: (ref: ScopedThreadRef, path: string | null) => void;
  setHideVisual: (ref: ScopedThreadRef, hide: boolean) => void;
  setViewingStateId: (ref: ScopedThreadRef, stateId: string | null) => void;
}

const EMPTY: ContextRailPresentation = {
  pinnedVisualPath: null,
  hideVisual: false,
  viewingStateId: null,
};

function updateThread(
  byThreadKey: Record<string, ContextRailPresentation>,
  threadKey: string,
  patch: Partial<ContextRailPresentation>,
): Record<string, ContextRailPresentation> {
  const current = byThreadKey[threadKey] ?? EMPTY;
  const next = { ...current, ...patch };
  if (next.pinnedVisualPath === null && next.hideVisual === false && next.viewingStateId === null) {
    if (!(threadKey in byThreadKey)) return byThreadKey;
    const { [threadKey]: _removed, ...rest } = byThreadKey;
    return rest;
  }
  return { ...byThreadKey, [threadKey]: next };
}

export const useContextRailPresentationStore = create<ContextRailPresentationStore>((set) => ({
  byThreadKey: {},
  pinVisual: (ref, path) =>
    set((state) => ({
      byThreadKey: updateThread(state.byThreadKey, scopedThreadKey(ref), {
        pinnedVisualPath: path,
      }),
    })),
  setHideVisual: (ref, hide) =>
    set((state) => ({
      byThreadKey: updateThread(state.byThreadKey, scopedThreadKey(ref), {
        hideVisual: hide,
      }),
    })),
  setViewingStateId: (ref, stateId) =>
    set((state) => ({
      byThreadKey: updateThread(state.byThreadKey, scopedThreadKey(ref), {
        viewingStateId: stateId,
      }),
    })),
}));

export function selectContextRailPresentation(
  byThreadKey: Record<string, ContextRailPresentation>,
  ref: ScopedThreadRef | null | undefined,
): ContextRailPresentation {
  if (!ref) return EMPTY;
  return byThreadKey[scopedThreadKey(ref)] ?? EMPTY;
}
