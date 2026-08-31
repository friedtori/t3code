import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import * as SqlSchema from "effect/unstable/sql/SqlSchema";
import { OrchestrationThreadContextVisualReference } from "@t3tools/contracts";

import { toPersistenceSqlError } from "../Errors.ts";
import {
  DeleteProjectionThreadContextStatesInput,
  ListProjectionThreadContextStatesInput,
  MarkProjectionThreadContextStateIncorrectInput,
  ProjectionThreadContextState,
  ProjectionThreadContextStateRepository,
  type ProjectionThreadContextStateRepositoryShape,
} from "../Services/ProjectionThreadContextStates.ts";

const ProjectionThreadContextStateRow = ProjectionThreadContextState.mapFields(
  Struct.assign({
    visualReference: Schema.NullOr(
      Schema.fromJsonString(OrchestrationThreadContextVisualReference),
    ),
  }),
);

const makeProjectionThreadContextStateRepository = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const upsertProjectionThreadContextStateRow = SqlSchema.void({
    Request: ProjectionThreadContextState,
    execute: (row) => sql`
      INSERT INTO projection_thread_context_states (
        state_id,
        thread_id,
        turn_id,
        current,
        changed,
        open,
        visual_reference_json,
        reason,
        tool_signal,
        raw_emission,
        marked_incorrect_at,
        created_at
      )
      VALUES (
        ${row.stateId},
        ${row.threadId},
        ${row.turnId},
        ${row.current},
        ${row.changed},
        ${row.open},
        ${row.visualReference === null ? null : JSON.stringify(row.visualReference)},
        ${row.reason},
        ${row.toolSignal},
        ${row.rawEmission},
        ${row.markedIncorrectAt},
        ${row.createdAt}
      )
      ON CONFLICT (state_id)
      DO UPDATE SET
        thread_id = excluded.thread_id,
        turn_id = excluded.turn_id,
        current = excluded.current,
        changed = excluded.changed,
        open = excluded.open,
        visual_reference_json = excluded.visual_reference_json,
        reason = excluded.reason,
        tool_signal = excluded.tool_signal,
        raw_emission = excluded.raw_emission,
        marked_incorrect_at = excluded.marked_incorrect_at,
        created_at = excluded.created_at
    `,
  });

  const markIncorrectProjectionThreadContextStateRow = SqlSchema.void({
    Request: MarkProjectionThreadContextStateIncorrectInput,
    execute: ({ stateId, markedIncorrectAt }) => sql`
      UPDATE projection_thread_context_states
      SET marked_incorrect_at = ${markedIncorrectAt}
      WHERE state_id = ${stateId}
    `,
  });

  const listProjectionThreadContextStateRows = SqlSchema.findAll({
    Request: ListProjectionThreadContextStatesInput,
    Result: ProjectionThreadContextStateRow,
    execute: ({ threadId }) => sql`
      SELECT
        state_id AS "stateId",
        thread_id AS "threadId",
        turn_id AS "turnId",
        current,
        changed,
        open,
        visual_reference_json AS "visualReference",
        reason,
        tool_signal AS "toolSignal",
        raw_emission AS "rawEmission",
        marked_incorrect_at AS "markedIncorrectAt",
        created_at AS "createdAt"
      FROM projection_thread_context_states
      WHERE thread_id = ${threadId}
      ORDER BY created_at ASC, state_id ASC
    `,
  });

  const deleteProjectionThreadContextStateRows = SqlSchema.void({
    Request: DeleteProjectionThreadContextStatesInput,
    execute: ({ threadId }) => sql`
      DELETE FROM projection_thread_context_states
      WHERE thread_id = ${threadId}
    `,
  });

  const upsert: ProjectionThreadContextStateRepositoryShape["upsert"] = (row) =>
    upsertProjectionThreadContextStateRow(row).pipe(
      Effect.mapError(toPersistenceSqlError("ProjectionThreadContextStateRepository.upsert:query")),
    );

  const markIncorrect: ProjectionThreadContextStateRepositoryShape["markIncorrect"] = (input) =>
    markIncorrectProjectionThreadContextStateRow(input).pipe(
      Effect.mapError(
        toPersistenceSqlError("ProjectionThreadContextStateRepository.markIncorrect:query"),
      ),
    );

  const listByThreadId: ProjectionThreadContextStateRepositoryShape["listByThreadId"] = (input) =>
    listProjectionThreadContextStateRows(input).pipe(
      Effect.mapError(
        toPersistenceSqlError("ProjectionThreadContextStateRepository.listByThreadId:query"),
      ),
    );

  const deleteByThreadId: ProjectionThreadContextStateRepositoryShape["deleteByThreadId"] = (
    input,
  ) =>
    deleteProjectionThreadContextStateRows(input).pipe(
      Effect.mapError(
        toPersistenceSqlError("ProjectionThreadContextStateRepository.deleteByThreadId:query"),
      ),
    );

  return {
    upsert,
    markIncorrect,
    listByThreadId,
    deleteByThreadId,
  } satisfies ProjectionThreadContextStateRepositoryShape;
});

export const ProjectionThreadContextStateRepositoryLive = Layer.effect(
  ProjectionThreadContextStateRepository,
  makeProjectionThreadContextStateRepository,
);
