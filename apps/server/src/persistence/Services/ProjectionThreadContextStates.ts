import {
  IsoDateTime,
  OrchestrationThreadContextStateId,
  OrchestrationThreadContextVisualReference,
  ThreadId,
  TrimmedNonEmptyString,
  TurnId,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";

import type { ProjectionRepositoryError } from "../Errors.ts";

export const ProjectionThreadContextState = Schema.Struct({
  stateId: OrchestrationThreadContextStateId,
  threadId: ThreadId,
  turnId: Schema.NullOr(TurnId),
  current: TrimmedNonEmptyString,
  changed: TrimmedNonEmptyString,
  open: TrimmedNonEmptyString,
  visualReference: Schema.NullOr(OrchestrationThreadContextVisualReference),
  reason: Schema.NullOr(TrimmedNonEmptyString),
  toolSignal: Schema.NullOr(Schema.Literals(["high", "medium", "low"])),
  rawEmission: TrimmedNonEmptyString,
  markedIncorrectAt: Schema.NullOr(IsoDateTime),
  createdAt: IsoDateTime,
});
export type ProjectionThreadContextState = typeof ProjectionThreadContextState.Type;

export const ListProjectionThreadContextStatesInput = Schema.Struct({
  threadId: ThreadId,
});
export type ListProjectionThreadContextStatesInput =
  typeof ListProjectionThreadContextStatesInput.Type;

export const DeleteProjectionThreadContextStatesInput = Schema.Struct({
  threadId: ThreadId,
});
export type DeleteProjectionThreadContextStatesInput =
  typeof DeleteProjectionThreadContextStatesInput.Type;

export const MarkProjectionThreadContextStateIncorrectInput = Schema.Struct({
  stateId: OrchestrationThreadContextStateId,
  markedIncorrectAt: IsoDateTime,
});
export type MarkProjectionThreadContextStateIncorrectInput =
  typeof MarkProjectionThreadContextStateIncorrectInput.Type;

export interface ProjectionThreadContextStateRepositoryShape {
  readonly upsert: (
    contextState: ProjectionThreadContextState,
  ) => Effect.Effect<void, ProjectionRepositoryError>;
  readonly markIncorrect: (
    input: MarkProjectionThreadContextStateIncorrectInput,
  ) => Effect.Effect<void, ProjectionRepositoryError>;
  readonly listByThreadId: (
    input: ListProjectionThreadContextStatesInput,
  ) => Effect.Effect<ReadonlyArray<ProjectionThreadContextState>, ProjectionRepositoryError>;
  readonly deleteByThreadId: (
    input: DeleteProjectionThreadContextStatesInput,
  ) => Effect.Effect<void, ProjectionRepositoryError>;
}

export class ProjectionThreadContextStateRepository extends Context.Service<
  ProjectionThreadContextStateRepository,
  ProjectionThreadContextStateRepositoryShape
>()(
  "t3/persistence/Services/ProjectionThreadContextStates/ProjectionThreadContextStateRepository",
) {}
