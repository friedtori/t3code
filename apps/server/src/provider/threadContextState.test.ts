import { describe, expect, it } from "vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OrchestrationThread, OrchestrationThreadContextState } from "@t3tools/contracts";

import {
  THREAD_CONTEXT_STATE_CLOSE_TAG,
  THREAD_CONTEXT_STATE_INSTRUCTIONS,
  THREAD_CONTEXT_STATE_OPEN_TAG,
  extractThreadContextState,
  isQualifyingContextEmission,
} from "./threadContextState.ts";

const validPayload = {
  current: "Shipping context rail P0",
  changed: "Extract + contracts land",
  open: "Wire UI next",
  visual_reference: { path: "shots/rail.png", title: "Rail" },
  reason: "Completed extract work",
  tool_signal: "high" as const,
};

function wrap(json: string): string {
  return `${THREAD_CONTEXT_STATE_OPEN_TAG}\n${json}\n${THREAD_CONTEXT_STATE_CLOSE_TAG}`;
}

describe("extractThreadContextState", () => {
  it("emits a valid block and strips it from transcript text", () => {
    const raw = JSON.stringify(validPayload);
    const text = `Here is the summary.\n\n${wrap(raw)}`;
    const { cleanedText, emission } = extractThreadContextState(text);

    expect(cleanedText).toBe("Here is the summary.");
    expect(emission).not.toBeNull();
    expect(emission?.current).toBe(validPayload.current);
    expect(emission?.changed).toBe(validPayload.changed);
    expect(emission?.open).toBe(validPayload.open);
    expect(emission?.visualReference).toEqual({
      path: "shots/rail.png",
      title: "Rail",
    });
    expect(emission?.reason).toBe("Completed extract work");
    expect(emission?.toolSignal).toBe("high");
    expect(emission?.rawEmission).toBe(raw);
    expect(isQualifyingContextEmission(emission)).toBe(true);
  });

  it("returns null emission when assistant text has no block", () => {
    const text = "Just a normal assistant reply with no context state.";
    const { cleanedText, emission } = extractThreadContextState(text);
    expect(cleanedText).toBe(text);
    expect(emission).toBeNull();
    expect(isQualifyingContextEmission(emission)).toBe(false);
  });

  it("strips invalid JSON blocks silently and returns null emission", () => {
    const text = `Done.\n\n${wrap("{not-json")}`;
    const { cleanedText, emission } = extractThreadContextState(text);
    expect(cleanedText).toBe("Done.");
    expect(emission).toBeNull();
  });

  it("strips blocks missing required fields and returns null emission", () => {
    const text = `Almost.\n\n${wrap(JSON.stringify({ current: "only current" }))}`;
    const { cleanedText, emission } = extractThreadContextState(text);
    expect(cleanedText).toBe("Almost.");
    expect(emission).toBeNull();
  });

  it("rejects blank required fields", () => {
    const text = wrap(
      JSON.stringify({
        current: "  ",
        changed: "did something",
        open: "next",
      }),
    );
    const { cleanedText, emission } = extractThreadContextState(text);
    expect(cleanedText).toBe("");
    expect(emission).toBeNull();
  });

  it("preserves exact rawEmission inner text", () => {
    const raw = `{"current":"A","changed":"B","open":"C","reason":"r"}`;
    const { emission } = extractThreadContextState(`Intro\n${wrap(raw)}`);
    expect(emission?.rawEmission).toBe(raw);
  });

  it("accepts null visual_reference and optional fields omitted", () => {
    const raw = JSON.stringify({
      current: "Now",
      changed: "Changed",
      open: "Open",
      visual_reference: null,
    });
    const { emission } = extractThreadContextState(wrap(raw));
    expect(emission?.visualReference).toBeNull();
    expect(emission?.reason).toBeNull();
    expect(emission?.toolSignal).toBeNull();
  });
});

describe("THREAD_CONTEXT_STATE_INSTRUCTIONS", () => {
  it("documents emit vs no-emit triggers and exact tags", () => {
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS).toContain(THREAD_CONTEXT_STATE_OPEN_TAG);
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS).toContain(THREAD_CONTEXT_STATE_CLOSE_TAG);
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS).toMatch(/Class 1/);
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS).toMatch(/Do NOT emit/);
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS).toMatch(/at most one/);
  });

  it("is the single shared constant providers must inject (no forked copy)", () => {
    // Injection coverage (adapters must import this export, not a local string):
    // - Codex: buildCodexDeveloperInstructions
    // - Claude: systemPrompt.append
    // - OpenCode: session.promptAsync system
    // Cursor/Grok ACP: no developer/system instruction surface
    expect(THREAD_CONTEXT_STATE_INSTRUCTIONS.length).toBeGreaterThan(100);
  });
});

describe("OrchestrationThreadContextState contract decode", () => {
  it("decodes snapshots and defaults empty contextStates", async () => {
    const decodeState = Schema.decodeUnknownEffect(OrchestrationThreadContextState);
    const decodeThread = Schema.decodeUnknownEffect(OrchestrationThread);

    const state = await Effect.runPromise(
      decodeState({
        id: "ctx:thread-1:turn:turn-1",
        turnId: "turn-1",
        current: "Building the context rail",
        changed: "Added extract + contracts",
        open: "Wire the projector next",
        visualReference: {
          path: "docs/mock.png",
          title: "Mock",
          provenance: "agent",
        },
        reason: "Completed extract work",
        toolSignal: "medium",
        rawEmission: '{"current":"Building the context rail"}',
        markedIncorrectAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      }),
    );
    expect(state.current).toBe("Building the context rail");
    expect(state.visualReference?.provenance).toBe("agent");

    const thread = await Effect.runPromise(
      decodeThread({
        id: "thread-legacy",
        projectId: "project-1",
        title: "Legacy",
        modelSelection: { instanceId: "codex", model: "gpt-5.4" },
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        latestTurn: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        archivedAt: null,
        settledOverride: null,
        settledAt: null,
        deletedAt: null,
        messages: [],
        proposedPlans: [],
        activities: [],
        checkpoints: [],
        session: null,
      }),
    );
    expect(thread.contextStates).toEqual([]);
  });
});
