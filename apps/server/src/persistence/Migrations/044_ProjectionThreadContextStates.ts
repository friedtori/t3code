import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  yield* sql`
    CREATE TABLE IF NOT EXISTS projection_thread_context_states (
      state_id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      turn_id TEXT,
      current TEXT NOT NULL,
      changed TEXT NOT NULL,
      open TEXT NOT NULL,
      visual_reference_json TEXT,
      reason TEXT,
      tool_signal TEXT,
      raw_emission TEXT NOT NULL,
      marked_incorrect_at TEXT,
      created_at TEXT NOT NULL
    )
  `;

  yield* sql`
    CREATE INDEX IF NOT EXISTS idx_projection_thread_context_states_thread_created
    ON projection_thread_context_states(thread_id, created_at)
  `;
});
