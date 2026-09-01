# Context Rail (P0)

> Maintainer notes for the prototype Context Rail. Not user-facing product docs.

## What it is

A right-side panel that shows compact model-authored **thread working state**:

- `current` — what is true now / the objective
- `changed` — meaningful work since the previous state
- `open` — unresolved / what should happen next
- optional `visual_reference`

Flow is one-way only: **agent → structured emission → rail → human**. Presentation controls (pin/hide visual, mark incorrect, browse prior snapshots) do **not** feed the agent conversation context.

## Emission

Providers that expose a developer/system instruction surface get
`THREAD_CONTEXT_STATE_INSTRUCTIONS` (shared constant — do not duplicate):

| Provider      | Injection surface                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Codex         | `developer_instructions` via `buildCodexDeveloperInstructions`                                                                        |
| Claude        | `systemPrompt.append` on the Claude Agent SDK preset                                                                                  |
| OpenCode      | `system` on `session.promptAsync`                                                                                                     |
| Cursor / Grok | **None** — ACP `session/new` and `session/prompt` have no developer/system instruction field; do not stuff this into user prompt text |

The model may emit at most one:

```xml
<thread_context_state>
{"current":"...","changed":"...","open":"..."}
</thread_context_state>
```

`extractThreadContextState` in `apps/server/src/provider/threadContextState.ts` parses the first complete block, strips it from assistant transcript text, and returns a structured emission. Invalid / incomplete blocks are stripped silently with no emission.

`ProviderRuntimeIngestion.finalizeAssistantMessage` dispatches `thread.context-state.append` when a valid emission is present, then completes the assistant message with cleaned text so the block never appears in chat.

## Persistence & contracts

- Contract type: `OrchestrationThreadContextState` on `OrchestrationThread.contextStates`
- Events: `thread.context-state-appended`, `thread.context-state-marked-incorrect`
- Projection table: `projection_thread_context_states` (migration 044)
- Cap: 20 snapshots per thread (oldest dropped)

## UI

Singleton right-panel surface `kind: "context"`. See `ContextRailPanel` and `contextRailPresentationStore` (local pin/hide only).
