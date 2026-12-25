/* oxlint-disable t3code/no-untranslated-copy -- feed protocol errors and the prompt we send to the crew, not UI copy */
import { useAtomValue } from "@effect/atom-react";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

const crewFeedUrl = "http://127.0.0.1:7791";

const THREADS_POLL_MS = 20_000;
const WAITING_POLL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 5_000;

const CrewPr = Schema.Struct({
  ref: Schema.String,
  url: Schema.String,
  state: Schema.String,
  checks: Schema.String,
  review: Schema.NullOr(Schema.String),
});
export type CrewPr = typeof CrewPr.Type;

const CrewThread = Schema.Struct({
  member: Schema.NullOr(Schema.String),
  brief: Schema.NullOr(Schema.String),
  title: Schema.NullOr(Schema.String),
  stage: Schema.NullOr(Schema.String),
  next: Schema.NullOr(Schema.String),
  waiting: Schema.optionalKey(Schema.NullOr(Schema.String)),
  prs: Schema.optionalKey(Schema.Array(CrewPr)),
});
export type CrewThread = typeof CrewThread.Type;

const CrewThreadsPayload = Schema.Struct({
  generatedAt: Schema.String,
  threads: Schema.Record(Schema.String, CrewThread),
});
export type CrewThreadsPayload = typeof CrewThreadsPayload.Type;

const CrewDecision = Schema.Struct({
  question: Schema.String,
  recommendation: Schema.optionalKey(Schema.NullOr(Schema.String)),
  reason: Schema.optionalKey(Schema.NullOr(Schema.String)),
  onlyJags: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type CrewDecision = typeof CrewDecision.Type;

const CrewWaitingItem = Schema.Struct({
  brief: Schema.String,
  title: Schema.NullOr(Schema.String),
  stage: Schema.String,
  owner: Schema.String,
  kind: Schema.String,
  ageDays: Schema.Number,
  action: Schema.String,
  short: Schema.String,
  ask: Schema.optionalKey(Schema.NullOr(Schema.String)),
  decisions: Schema.optionalKey(Schema.Array(CrewDecision)),
  blocks: Schema.optionalKey(Schema.NullOr(Schema.String)),
  stream: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type CrewWaitingItem = typeof CrewWaitingItem.Type;

const CrewWaitingPayload = Schema.Struct({
  generatedAt: Schema.String,
  waiting: Schema.Array(CrewWaitingItem),
});
export type CrewWaitingPayload = typeof CrewWaitingPayload.Type;

export type CrewThreadAssignment = CrewThread & { readonly member: string };

class CrewFeedReadError extends Schema.TaggedError<CrewFeedReadError>()("CrewFeedReadError", {
  cause: Schema.Defect(),
}) {
  override get message(): string {
    return "Could not read the crew feed.";
  }
}

async function readCrewFeed(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${crewFeedUrl}${path}`, { signal });
  if (!response.ok) throw new Error(`Crew feed answered ${response.status}`);
  return response.json();
}

// An unreachable or malformed feed reads as `null` (offline) until the next poll succeeds; there
// are no retries in between.
function pollCrewFeed<A>(path: string, schema: Schema.Decoder<A>, intervalMs: number) {
  return Stream.fromEffectSchedule(
    Effect.tryPromise({
      try: (signal) => readCrewFeed(path, signal),
      catch: (cause) => new CrewFeedReadError({ cause }),
    }).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(schema)),
      Effect.timeout(REQUEST_TIMEOUT_MS),
      Effect.orElseSucceed((): A | null => null),
    ),
    Schedule.spaced(intervalMs),
  );
}

const crewThreadsAtom = Atom.make(
  pollCrewFeed("/v1/threads", CrewThreadsPayload, THREADS_POLL_MS),
).pipe(Atom.withLabel("crew:threads"));

const crewWaitingAtom = Atom.make(
  pollCrewFeed("/v1/waiting", CrewWaitingPayload, WAITING_POLL_MS),
).pipe(Atom.withLabel("crew:waiting"));

const sameAssignment = (a: CrewThreadAssignment | null, b: CrewThreadAssignment | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.member === b.member &&
    a.brief === b.brief &&
    a.title === b.title &&
    a.stage === b.stage &&
    a.next === b.next &&
    a.waiting === b.waiting &&
    JSON.stringify(a.prs ?? []) === JSON.stringify(b.prs ?? []));

function readAssignment(
  payload: CrewThreadsPayload | null,
  threadId: string,
): CrewThreadAssignment | null {
  if (payload === null || !Object.hasOwn(payload.threads, threadId)) return null;
  const thread = payload.threads[threadId];
  return thread?.member ? { ...thread, member: thread.member } : null;
}

// Per thread and compared by value, so a poll re-renders only the rows whose assignment changed.
const crewThreadAssignmentAtom = Atom.family((threadId: string) =>
  Atom.make((get) =>
    readAssignment(
      AsyncResult.getOrElse(get(crewThreadsAtom), () => null),
      threadId,
    ),
  ).pipe(Atom.withEquality(sameAssignment), Atom.withLabel(`crew:thread:${threadId}`)),
);

export function useCrewThreadAssignment(threadId: string): CrewThreadAssignment | null {
  return useAtomValue(crewThreadAssignmentAtom(threadId));
}

/** `undefined` until the first read settles; `null` while the feed is offline. */
export function useCrewThreads(): CrewThreadsPayload | null | undefined {
  return AsyncResult.getOrElse(useAtomValue(crewThreadsAtom), () => undefined);
}

/** `undefined` until the first read settles; `null` while the feed is offline. */
export function useCrewWaiting(): CrewWaitingPayload | null | undefined {
  return AsyncResult.getOrElse(useAtomValue(crewWaitingAtom), () => undefined);
}

export function crewMemberName(member: string): string {
  return member.charAt(0).toUpperCase() + member.slice(1);
}

export type WaitingAction = "done" | "answer" | "park" | "unpark" | "accept";

/** The feed's one write: records Jags's answer on a brief through waiting-on-jags.ts. Resolves to an error message, or null on success. */
export async function postWaitingAction(
  action: WaitingAction,
  body: { brief: string; said?: string; next?: string; question?: string },
): Promise<string | null> {
  try {
    const response = await fetch(`${crewFeedUrl}/v1/waiting/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-crew-intent": "jags" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const detail = (await response.json().catch(() => null)) as { error?: string } | null;
    return detail?.error ?? `Crew feed answered ${response.status}`;
  } catch {
    return "Crew feed is offline.";
  }
}

export interface CrewBriefUpdate {
  readonly file: string;
  readonly date: string;
  readonly title: string;
  readonly by: string | null;
  readonly outcome: string;
}

export interface CrewBriefDocument {
  readonly key: string;
  readonly updates?: ReadonlyArray<CrewBriefUpdate>;
  readonly path: string;
  readonly markdown: string;
}

export async function fetchCrewBrief(key: string): Promise<CrewBriefDocument | null> {
  try {
    const response = await fetch(`${crewFeedUrl}/v1/brief/${encodeURIComponent(key)}`);
    return response.ok ? ((await response.json()) as CrewBriefDocument) : null;
  } catch {
    return null;
  }
}

/** The prompt a "continue" thread starts with; the crew's hooks route it to the brief. */
export function crewContinuePrompt(brief: string): string {
  return `Continue the brief ${brief}.`;
}
