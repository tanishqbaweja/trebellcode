// Threads, turns and items as a timeline read gives them (WIRE-SHAPE-01): the shapes the relay already stores. The schemas in
// src/ui-protocol/ (S1-6 and the items after it) become the source of these types once they exist; until then they follow the spec.
// Times named ...At are seconds, ...Ms milliseconds.

export type ThreadStatusType = "idle" | "active" | "systemError";

export interface ThreadRecord {
  readonly id: string;
  readonly runtime: string;
  readonly providerSessionId: string | null;
  readonly cwd: string | null;
  readonly model: string | null;
  readonly agent: string | null;
  readonly name: string | null;
  readonly preview: string | null;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly status: { readonly type: ThreadStatusType; readonly activeFlags?: readonly string[] };
  readonly archived: boolean;
  readonly section: string | null;
}

export type TurnStatus = "inProgress" | "completed" | "failed" | "cancelled";

export interface TurnRecord {
  readonly id: string;
  readonly threadId: string;
  readonly status: TurnStatus;
  readonly startedAt: number | null;
  readonly startedAtMs: number | null;
  readonly completedAt: number | null;
  readonly durationMs: number | null;
  readonly error: unknown;
  readonly model: string | null;
  readonly modelLabel: string | null;
  readonly permissionProfile: string | null;
}

/** An item of a turn: its kind (type), its id, unique within its turn, and the fields of its kind (WIRE-SHAPE-02). */
export interface ItemRecord {
  readonly type: string;
  readonly id: string;
  readonly threadId: string;
  readonly turnId: string;
  readonly [field: string]: unknown;
}
