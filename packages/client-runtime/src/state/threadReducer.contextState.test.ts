import { describe, expect, it } from "vitest";
import {
  EventId,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
  TurnId,
  type OrchestrationThread,
} from "@t3tools/contracts";

import { applyThreadDetailEvent } from "./threadReducer.ts";

const baseEventFields = {
  eventId: EventId.make("event-1"),
  commandId: null,
  causationEventId: null,
  correlationId: null,
  metadata: {},
} as const;

const baseThread: OrchestrationThread = {
  id: ThreadId.make("thread-1"),
  projectId: ProjectId.make("project-1"),
  title: "Test Thread",
  modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
  runtimeMode: "full-access",
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  latestTurn: null,
  createdAt: "2026-04-01T00:00:00.000Z",
  updatedAt: "2026-04-01T00:00:00.000Z",
  archivedAt: null,
  settledOverride: null,
  settledAt: null,
  deletedAt: null,
  messages: [],
  proposedPlans: [],
  contextStates: [],
  activities: [],
  checkpoints: [],
  session: null,
};

describe("thread context state reducer", () => {
  it("appends immutable snapshots and marks one incorrect", () => {
    const first = applyThreadDetailEvent(baseThread, {
      ...baseEventFields,
      sequence: 11,
      occurredAt: "2026-04-01T10:00:00.000Z",
      aggregateKind: "thread",
      aggregateId: ThreadId.make("thread-1"),
      type: "thread.context-state-appended",
      payload: {
        threadId: ThreadId.make("thread-1"),
        contextState: {
          id: "ctx:thread-1:turn:turn-1",
          turnId: TurnId.make("turn-1"),
          current: "Building rail",
          changed: "Extract landed",
          open: "Wire UI",
          visualReference: null,
          reason: "Class 1",
          toolSignal: "medium",
          rawEmission: '{"current":"Building rail"}',
          markedIncorrectAt: null,
          createdAt: "2026-04-01T10:00:00.000Z",
        },
      },
    });
    expect(first.kind).toBe("updated");
    if (first.kind !== "updated") return;

    const second = applyThreadDetailEvent(first.thread, {
      ...baseEventFields,
      sequence: 12,
      occurredAt: "2026-04-01T10:05:00.000Z",
      aggregateKind: "thread",
      aggregateId: ThreadId.make("thread-1"),
      type: "thread.context-state-appended",
      payload: {
        threadId: ThreadId.make("thread-1"),
        contextState: {
          id: "ctx:thread-1:turn:turn-2",
          turnId: TurnId.make("turn-2"),
          current: "Wiring UI",
          changed: "Panel skeleton",
          open: "Polish visual",
          visualReference: null,
          reason: "Class 1",
          toolSignal: "low",
          rawEmission: '{"current":"Wiring UI"}',
          markedIncorrectAt: null,
          createdAt: "2026-04-01T10:05:00.000Z",
        },
      },
    });
    expect(second.kind).toBe("updated");
    if (second.kind !== "updated") return;
    expect(second.thread.contextStates).toHaveLength(2);

    const marked = applyThreadDetailEvent(second.thread, {
      ...baseEventFields,
      sequence: 13,
      occurredAt: "2026-04-01T10:06:00.000Z",
      aggregateKind: "thread",
      aggregateId: ThreadId.make("thread-1"),
      type: "thread.context-state-marked-incorrect",
      payload: {
        threadId: ThreadId.make("thread-1"),
        contextStateId: "ctx:thread-1:turn:turn-2",
        markedIncorrectAt: "2026-04-01T10:06:00.000Z",
      },
    });
    expect(marked.kind).toBe("updated");
    if (marked.kind !== "updated") return;
    expect(marked.thread.contextStates[1]?.markedIncorrectAt).toBe("2026-04-01T10:06:00.000Z");
    expect(marked.thread.contextStates[0]?.markedIncorrectAt).toBeNull();
  });
});
