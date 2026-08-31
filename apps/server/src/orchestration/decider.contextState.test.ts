import { describe, expect, it } from "vitest";
import {
  CommandId,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
  type OrchestrationReadModel,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as NodeServices from "@effect/platform-node/NodeServices";

import { decideOrchestrationCommand } from "./decider.ts";
import { projectEvent } from "./projector.ts";

const NOW = "2026-01-01T00:00:00.000Z";

function makeReadModel(): OrchestrationReadModel {
  return {
    snapshotSequence: 0,
    projects: [],
    threads: [
      {
        id: ThreadId.make("thread-1"),
        projectId: ProjectId.make("project-1"),
        title: "Thread",
        modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        latestTurn: null,
        createdAt: NOW,
        updatedAt: NOW,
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
      },
    ],
    updatedAt: NOW,
  };
}

const run = <A>(effect: Effect.Effect<A, unknown, never>) =>
  Effect.runPromise(effect.pipe(Effect.provide(NodeServices.layer as Layer.Layer<never>)));

describe("thread context state decider/projector", () => {
  it("appends immutable snapshots and marks the latest incorrect", async () => {
    let model = makeReadModel();

    const first = await run(
      decideOrchestrationCommand({
        command: {
          type: "thread.context-state.append",
          commandId: CommandId.make("cmd-ctx-1"),
          threadId: ThreadId.make("thread-1"),
          contextState: {
            id: "ctx:thread-1:turn:turn-1",
            turnId: "turn-1",
            current: "Building rail",
            changed: "Extract landed",
            open: "Wire projector",
            visualReference: null,
            reason: "Class 1",
            toolSignal: "medium",
            rawEmission: '{"current":"Building rail"}',
            markedIncorrectAt: null,
            createdAt: "2026-01-01T00:01:00.000Z",
          },
          createdAt: "2026-01-01T00:01:00.000Z",
        },
        readModel: model,
      }) as Effect.Effect<unknown, unknown, never>,
    );
    const firstEvents = Array.isArray(first) ? first : [first];
    expect(firstEvents[0]).toMatchObject({ type: "thread.context-state-appended" });
    model = await run(
      projectEvent(model, { ...(firstEvents[0] as object), sequence: 1 } as never) as Effect.Effect<
        OrchestrationReadModel,
        unknown,
        never
      >,
    );

    const second = await run(
      decideOrchestrationCommand({
        command: {
          type: "thread.context-state.append",
          commandId: CommandId.make("cmd-ctx-2"),
          threadId: ThreadId.make("thread-1"),
          contextState: {
            id: "ctx:thread-1:turn:turn-2",
            turnId: "turn-2",
            current: "Wiring UI",
            changed: "Panel skeleton",
            open: "Polish visual",
            visualReference: null,
            reason: "Class 1",
            toolSignal: "low",
            rawEmission: '{"current":"Wiring UI"}',
            markedIncorrectAt: null,
            createdAt: "2026-01-01T00:02:00.000Z",
          },
          createdAt: "2026-01-01T00:02:00.000Z",
        },
        readModel: model,
      }) as Effect.Effect<unknown, unknown, never>,
    );
    const secondEvents = Array.isArray(second) ? second : [second];
    model = await run(
      projectEvent(model, {
        ...(secondEvents[0] as object),
        sequence: 2,
      } as never) as Effect.Effect<OrchestrationReadModel, unknown, never>,
    );

    expect(model.threads[0]?.contextStates).toHaveLength(2);
    expect(model.threads[0]?.contextStates[0]?.id).toBe("ctx:thread-1:turn:turn-1");
    expect(model.threads[0]?.contextStates[1]?.current).toBe("Wiring UI");

    const marked = await run(
      decideOrchestrationCommand({
        command: {
          type: "thread.context-state.mark-incorrect",
          commandId: CommandId.make("cmd-ctx-mark"),
          threadId: ThreadId.make("thread-1"),
          contextStateId: "ctx:thread-1:turn:turn-2",
          createdAt: "2026-01-01T00:03:00.000Z",
        },
        readModel: model,
      }) as Effect.Effect<unknown, unknown, never>,
    );
    const markedEvents = Array.isArray(marked) ? marked : [marked];
    expect(markedEvents[0]).toMatchObject({ type: "thread.context-state-marked-incorrect" });
    model = await run(
      projectEvent(model, {
        ...(markedEvents[0] as object),
        sequence: 3,
      } as never) as Effect.Effect<OrchestrationReadModel, unknown, never>,
    );

    expect(model.threads[0]?.contextStates[1]?.markedIncorrectAt).toBe(
      "2026-01-01T00:03:00.000Z",
    );
    expect(model.threads[0]?.contextStates[0]?.markedIncorrectAt).toBeNull();
  });
});
