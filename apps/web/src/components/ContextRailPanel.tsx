/**
 * Context Rail: ambient right-panel surface for model-emitted thread working state.
 * One-way drip only — presentation controls do not feed the agent.
 */
import type {
  EnvironmentId,
  OrchestrationThreadContextState,
  ScopedThreadRef,
  ThreadId,
} from "@t3tools/contracts";
import { ChevronDown, Crosshair, Pin, PinOff } from "lucide-react";
import { useMemo, useState } from "react";

import { useAssetUrlState } from "~/assets/assetUrls";
import { cn } from "~/lib/utils";
import { useAtomCommand } from "~/state/use-atom-command";
import { threadEnvironment } from "~/state/threads";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import {
  selectContextRailPresentation,
  useContextRailPresentationStore,
} from "~/contextRailPresentationStore";

export interface ContextRailPanelProps {
  environmentId: EnvironmentId;
  threadRef: ScopedThreadRef;
  projectTitle: string;
  threadTitle: string;
  contextStates: ReadonlyArray<OrchestrationThreadContextState>;
  composerFocused: boolean;
}

function visualLabel(
  provenance: OrchestrationThreadContextState["visualReference"] extends infer V
    ? V extends { provenance: infer P }
      ? P
      : never
    : never,
): string {
  switch (provenance) {
    case "pinned":
      return "Pinned visual";
    case "latest-tool":
      return "Latest tool visual";
    case "agent":
    default:
      return "Latest visual observation";
  }
}

function ContextVisual({
  environmentId,
  threadId,
  path,
  title,
  provenance,
  onPin,
  onHide,
  isPinned,
}: {
  environmentId: EnvironmentId;
  threadId: ThreadId;
  path: string;
  title?: string;
  provenance: "agent" | "latest-tool" | "pinned";
  onPin: () => void;
  onHide: () => void;
  isPinned: boolean;
}) {
  const [hover, setHover] = useState(false);
  const asset = useAssetUrlState(environmentId, {
    _tag: "workspace-file",
    threadId,
    path,
  });
  const url = asset._tag === "Success" ? asset.url : null;

  return (
    <div
      className="relative z-10 space-y-1.5"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground/80">
          {visualLabel(provenance)}
        </p>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-6 px-1.5 text-muted-foreground"
            onClick={onPin}
            aria-label={isPinned ? "Unpin visual" : "Pin visual"}
          >
            {isPinned ? <PinOff className="size-3" /> : <Pin className="size-3" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-6 px-1.5 text-muted-foreground"
            onClick={onHide}
          >
            Hide
          </Button>
        </div>
      </div>
      <div className="relative rounded-md border border-border/50 bg-muted/20">
        {url ? (
          <img src={url} alt={title ?? "Context visual"} className="max-h-36 w-full rounded-md object-cover" />
        ) : (
          <div className="flex h-24 items-center justify-center px-3 text-center text-xs text-muted-foreground">
            {title ?? path}
          </div>
        )}
        {hover && url ? (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-md bg-background/95 p-1 shadow-md ring-1 ring-border/60">
            <img
              src={url}
              alt={title ?? "Context visual preview"}
              className="max-h-56 w-full object-contain"
            />
          </div>
        ) : null}
      </div>
      {title ? <p className="truncate text-xs text-muted-foreground">{title}</p> : null}
    </div>
  );
}

function Section({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <section className="space-y-1">
      <h3 className="text-[11px] uppercase tracking-wide text-muted-foreground/80">{label}</h3>
      <p
        className={cn(
          "whitespace-pre-wrap text-sm leading-relaxed text-foreground/85",
          emphasize && "text-foreground",
        )}
      >
        {value}
      </p>
    </section>
  );
}

export function ContextRailPanel({
  environmentId,
  threadRef,
  projectTitle,
  threadTitle,
  contextStates,
  composerFocused,
}: ContextRailPanelProps) {
  const presentation = useContextRailPresentationStore((state) =>
    selectContextRailPresentation(state.byThreadKey, threadRef),
  );
  const pinVisual = useContextRailPresentationStore((state) => state.pinVisual);
  const setHideVisual = useContextRailPresentationStore((state) => state.setHideVisual);
  const setViewingStateId = useContextRailPresentationStore((state) => state.setViewingStateId);

  const markIncorrect = useAtomCommand(threadEnvironment.markContextStateIncorrect, {
    reportFailure: false,
  });

  const sorted = useMemo(
    () =>
      [...contextStates].toSorted(
        (left, right) =>
          right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id),
      ),
    [contextStates],
  );
  const latest = sorted[0] ?? null;
  const viewing =
    presentation.viewingStateId === null
      ? latest
      : (sorted.find((entry) => entry.id === presentation.viewingStateId) ?? latest);
  const previous = sorted.slice(1);
  const [historyOpen, setHistoryOpen] = useState(false);

  const visualPath = presentation.pinnedVisualPath ?? viewing?.visualReference?.path ?? null;
  const visualProvenance = presentation.pinnedVisualPath
    ? ("pinned" as const)
    : (viewing?.visualReference?.provenance ?? "agent");

  if (!latest || !viewing) {
    return (
      <div className="flex h-full flex-col gap-3 p-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 text-foreground/80">
          <Crosshair className="size-3.5" />
          <span className="text-xs font-medium">Context</span>
        </div>
        <p className="text-xs leading-relaxed">
          Compact working state will appear here when the agent emits a context snapshot.
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-4 p-4">
        <header
          className={cn(
            "space-y-0.5 border-l-2 pl-2.5 transition-[border-color,opacity] duration-150",
            composerFocused
              ? "border-foreground/40 opacity-100"
              : "border-transparent opacity-70",
          )}
        >
          <p
            className={cn(
              "truncate text-[11px] uppercase tracking-wide",
              composerFocused ? "text-muted-foreground" : "text-muted-foreground/70",
            )}
          >
            {projectTitle}
          </p>
          <p
            className={cn(
              "truncate text-sm font-medium",
              composerFocused ? "text-foreground" : "text-foreground/80",
            )}
          >
            {threadTitle}
          </p>
        </header>

        {!presentation.hideVisual && visualPath ? (
          <ContextVisual
            environmentId={environmentId}
            threadId={threadRef.threadId}
            path={visualPath}
            {...(viewing.visualReference?.title !== undefined
              ? { title: viewing.visualReference.title }
              : {})}
            provenance={visualProvenance}
            isPinned={presentation.pinnedVisualPath !== null}
            onPin={() =>
              pinVisual(threadRef, presentation.pinnedVisualPath === visualPath ? null : visualPath)
            }
            onHide={() => setHideVisual(threadRef, true)}
          />
        ) : null}

        {presentation.hideVisual ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="self-start text-muted-foreground"
            onClick={() => setHideVisual(threadRef, false)}
          >
            Show visual
          </Button>
        ) : null}

        <Section label="Current" value={viewing.current} emphasize={composerFocused} />
        <Section label="Changed" value={viewing.changed} />
        <Section label="Open" value={viewing.open} />

        {viewing.markedIncorrectAt ? (
          <p className="text-xs text-muted-foreground">Marked incorrect</p>
        ) : null}

        {latest.id === viewing.id && !latest.markedIncorrectAt ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="self-start text-muted-foreground"
            onClick={() => {
              void markIncorrect({
                environmentId,
                input: {
                  threadId: threadRef.threadId,
                  contextStateId: latest.id,
                },
              });
            }}
          >
            Mark incorrect
          </Button>
        ) : null}

        {presentation.viewingStateId !== null && presentation.viewingStateId !== latest.id ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="self-start text-muted-foreground"
            onClick={() => setViewingStateId(threadRef, null)}
          >
            Back to latest
          </Button>
        ) : null}

        {previous.length > 0 ? (
          <div className="space-y-2 border-t border-border/40 pt-3">
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setHistoryOpen((open) => !open)}
            >
              <ChevronDown
                className={cn(
                  "size-3 transition-transform",
                  historyOpen ? "rotate-0" : "-rotate-90",
                )}
              />
              {previous.length} previous {previous.length === 1 ? "state" : "states"}
            </button>
            {historyOpen ? (
              <ul className="space-y-1.5">
                {previous.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className={cn(
                        "w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted/40",
                        presentation.viewingStateId === entry.id && "bg-muted/50",
                      )}
                      onClick={() => setViewingStateId(threadRef, entry.id)}
                    >
                      <span className="line-clamp-2 text-foreground/80">{entry.current}</span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {entry.createdAt}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </ScrollArea>
  );
}
