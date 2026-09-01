/**
 * Thread context-state emissions: compact model-authored working state that
 * feeds the Context Rail. One-way drip only (agent → structured block → rail).
 * Blocks are stripped from assistant transcript text so they never render in chat.
 */

export const THREAD_CONTEXT_STATE_OPEN_TAG = "<thread_context_state>";
export const THREAD_CONTEXT_STATE_CLOSE_TAG = "</thread_context_state>";

/**
 * Concise developer-instruction block. Append to provider prompts so the model
 * knows when to emit a context-state snapshot and when to stay quiet.
 */
export const THREAD_CONTEXT_STATE_INSTRUCTIONS = `
## Thread context state (Context Rail)

When meaningful work lands, emit at most one \`<thread_context_state>\` block at the end of your response so the Context Rail can show compact working state. Do not mention this block to the user.

Emit after:
1. Class 1 — completed meaningful work (implemented a change, finished a multi-step task, landed a clear milestone).
2. Class 2 — a significant decision that changes the objective, approach, or next steps.

Do NOT emit for:
- Acknowledgments ("yep", "try that", "sounds good")
- Basic reads, greps, exploration, or status checks with no lasting outcome
- Minor clarifications that do not change the working state

Keep the tags exactly \`<thread_context_state>\` and \`</thread_context_state>\`. Put JSON only inside the tags:

\`\`\`
<thread_context_state>
{"current":"...","changed":"...","open":"...","visual_reference":null,"reason":"...","tool_signal":"medium"}
</thread_context_state>
\`\`\`

Required fields (non-empty strings):
- \`current\` — what is true now / the active objective
- \`changed\` — meaningful work since the previous state
- \`open\` — unresolved items / what should happen next

Optional:
- \`visual_reference\` — \`{ "path"?: string, "title"?: string }\` or null
- \`reason\` — why this update was emitted
- \`tool_signal\` — \`"high"\` | \`"medium"\` | \`"low"\`

Emit at most one block per qualifying turn, at the end of the response. Never put the block in the middle of user-visible prose.
`.trim();

export type ParsedThreadContextVisualReference = {
  readonly path?: string;
  readonly title?: string;
};

export type ParsedThreadContextState = {
  readonly current: string;
  readonly changed: string;
  readonly open: string;
  readonly visualReference: ParsedThreadContextVisualReference | null;
  readonly reason: string | null;
  readonly toolSignal: "high" | "medium" | "low" | null;
  readonly rawEmission: string;
};

const TAG_BLOCK_RE = /<thread_context_state>\s*([\s\S]*?)\s*<\/thread_context_state>/i;

function trimNonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseVisualReference(value: unknown): ParsedThreadContextVisualReference | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const path = trimNonEmpty(record.path);
  const title = trimNonEmpty(record.title);
  if (path === null && title === null) return null;
  return {
    ...(path !== null ? { path } : {}),
    ...(title !== null ? { title } : {}),
  };
}

function parseToolSignal(value: unknown): "high" | "medium" | "low" | null {
  return value === "high" || value === "medium" || value === "low" ? value : null;
}

function parseEmission(rawInner: string): ParsedThreadContextState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawInner);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  const current = trimNonEmpty(record.current);
  const changed = trimNonEmpty(record.changed);
  const open = trimNonEmpty(record.open);
  if (current === null || changed === null || open === null) {
    return null;
  }
  return {
    current,
    changed,
    open,
    visualReference: parseVisualReference(record.visual_reference),
    reason: trimNonEmpty(record.reason),
    toolSignal: parseToolSignal(record.tool_signal),
    rawEmission: rawInner,
  };
}

/**
 * Parse the first complete `<thread_context_state>` block from assistant text.
 * Valid emissions are returned and stripped from `cleanedText`. Malformed tag
 * blocks are stripped silently with a null emission so they never leak into
 * the transcript. Text without a block is returned unchanged.
 */
export function extractThreadContextState(text: string): {
  cleanedText: string;
  emission: ParsedThreadContextState | null;
} {
  const match = TAG_BLOCK_RE.exec(text);
  if (!match || match.index === undefined) {
    return { cleanedText: text, emission: null };
  }

  const fullMatch = match[0];
  const rawInner = (match[1] ?? "").trim();
  const emission = parseEmission(rawInner);

  const before = text.slice(0, match.index);
  const after = text.slice(match.index + fullMatch.length);
  const cleanedText =
    `${before.trimEnd()}${before.trimEnd().length > 0 && after.trimStart().length > 0 ? "\n\n" : ""}${after.trimStart()}`.trimEnd();

  return { cleanedText, emission };
}

/** Structural gate: required fields present (prompt owns emit-threshold policy). */
export function isQualifyingContextEmission(
  emission: ParsedThreadContextState | null | undefined,
): emission is ParsedThreadContextState {
  if (!emission) return false;
  return (
    emission.current.trim().length > 0 &&
    emission.changed.trim().length > 0 &&
    emission.open.trim().length > 0
  );
}
