// The wire contract's types (docs/ui-spec/15-wire.md), inferred from its schemas in src/ui-protocol/, which the server's tests share.
// Every import here is for types alone and is erased by the build: the app carries neither the schemas nor zod, and checks no frame
// against them on its way to the store. The development build checks every frame with the schemas themselves (dev-check.ts).

import type { z } from "zod";
import type * as connections from "../../../src/ui-protocol/connections.mjs";
import type * as feed from "../../../src/ui-protocol/feed.mjs";
import type * as harnesses from "../../../src/ui-protocol/harnesses.mjs";
import type * as items from "../../../src/ui-protocol/items.mjs";
import type * as jobs from "../../../src/ui-protocol/jobs.mjs";
import type * as requests from "../../../src/ui-protocol/requests.mjs";
import type * as stream from "../../../src/ui-protocol/stream.mjs";
import type * as submit from "../../../src/ui-protocol/submit.mjs";
import type * as timeline from "../../../src/ui-protocol/timeline.mjs";
import type * as usage from "../../../src/ui-protocol/usage.mjs";

export type UserMessageItem = z.infer<typeof items.userMessageItem>;
export type TextSegmentItem = z.infer<typeof items.textSegmentItem>;
export type AgentMessageItem = z.infer<typeof items.agentMessageItem>;
export type PlanItem = z.infer<typeof items.planItem>;
export type ReasoningItem = z.infer<typeof items.reasoningItem>;
export type CommandExecutionItem = z.infer<typeof items.commandExecutionItem>;
export type ContextItem = z.infer<typeof items.contextItem>;
export type SessionHandoffItem = z.infer<typeof items.sessionHandoffItem>;
export type NoticeItem = z.infer<typeof items.noticeItem>;
export type ContextRoom = z.infer<typeof items.contextRoom>;
export type QuestionItem = z.infer<typeof items.questionItem>;
export type StepPicture = z.infer<typeof items.stepPicture>;
export type ToolStatus = z.infer<typeof items.toolStatus>;
/** An item of a kind the contract names, each kind with its own fields. */
export type KnownTimelineItem = z.infer<typeof items.knownTimelineItem>;
export type ItemKind = KnownTimelineItem["type"];
/** An item of a kind the window does not know, which still shows, as a step line naming its kind. */
export type UnknownTimelineItem = z.infer<typeof items.unknownTimelineItem>;
export type TimelineItem = z.infer<typeof items.timelineItem>;
export type SupersededMark = NonNullable<TextSegmentItem["superseded"]>;

export type TimelineThread = z.infer<typeof timeline.timelineThread>;
export type ThreadStatus = z.infer<typeof timeline.threadStatus>;
export type TimelineTurn = z.infer<typeof timeline.timelineTurn>;
export type LiveTurn = z.infer<typeof timeline.liveTurn>;
export type TurnStatus = z.infer<typeof timeline.turnStatus>;
export type TurnError = z.infer<typeof timeline.turnError>;
export type TurnPhaseValue = z.infer<typeof timeline.turnPhaseValue>;
export type ResumeResult = z.infer<typeof timeline.resumeResult>;

export type ItemStartedParams = z.infer<typeof stream.itemStarted>;
export type ItemCompletedParams = z.infer<typeof stream.itemCompleted>;
export type AgentMessageDeltaParams = z.infer<typeof stream.agentMessageDelta>;
export type ReasoningTextDeltaParams = z.infer<typeof stream.reasoningTextDelta>;
export type CommandOutputDeltaParams = z.infer<typeof stream.commandOutputDelta>;
export type ToolProgressParams = z.infer<typeof stream.toolProgress>;
export type ItemReadParams = z.infer<typeof stream.itemReadParams>;
export type ItemReadResult = z.infer<typeof stream.itemReadResult>;
export type TurnStartedParams = z.infer<typeof stream.turnStarted>;
export type TurnCompletedParams = z.infer<typeof stream.turnCompleted>;
export type ThreadStatusChangedParams = z.infer<typeof stream.threadStatusChanged>;
export type TurnPhaseParams = z.infer<typeof stream.turnPhase>;
export type TokenUsageParams = z.infer<typeof stream.tokenUsageUpdated>;
export type TokenUsage = TokenUsageParams["tokenUsage"];
export type ThreadCostParams = z.infer<typeof stream.threadCostChanged>;
/** What a thread's turns came to (USAGE-COUNT-01). */
export type ThreadCost = z.infer<typeof timeline.threadCost>;

export type ThreadFeedRecord = z.infer<typeof feed.threadRecord>;
export type ThreadsListResult = z.infer<typeof feed.threadsListResult>;
export type ThreadsChangedParams = z.infer<typeof feed.threadsChanged>;
export type ThreadNameUpdatedParams = z.infer<typeof feed.threadNameUpdated>;

/** What models cost (PROVIDER-PRICE-01). */
export type ModelPrices = z.infer<typeof usage.modelPricesResult>;
/** What the turns of a time and a place used and cost (USAGE-USED-01), the latest of them (USAGE-TURNS-01), and which models count as another (PROVIDER-SAME-01). */
export type UsageSums = z.infer<typeof usage.usageSummaryResult>;
export type LatestTurns = z.infer<typeof usage.usageTurnsResult>;
export type CountableModels = z.infer<typeof usage.countableModelsResult>;

/** An MCP server of the person's with what is known of it, and the list of them (CONNECT-SERVERS-01). */
export type ConnectionServer = z.infer<typeof connections.connectionServer>;
export type ConnectionsResult = z.infer<typeof connections.connectionsResult>;

/** A slow action the server runs (SETTINGS-JOB-01). */
export type Job = z.infer<typeof jobs.job>;
export type HarnessUpdate = z.infer<typeof harnesses.harnessUpdate>;
export type HarnessAccount = z.infer<typeof harnesses.harnessAccount>;
export type SignInProvider = z.infer<typeof harnesses.signInProvider>;
export type SignInWay = z.infer<typeof harnesses.signInWay>;

export type SubmissionPhaseParams = z.infer<typeof submit.submissionPhase>;
export type SubmissionFailedParams = z.infer<typeof submit.submissionFailed>;
export type SubmissionReadResult = z.infer<typeof submit.submissionReadResult>;
export type SubmitDraft = z.infer<typeof submit.submitDraft>;
export type SubmitParams = z.infer<typeof submit.submitParams>;
export type SendOnItsWay = z.infer<typeof submit.sendOnItsWay>;

export type TurnPlan = z.infer<typeof timeline.turnPlan>;
export type TurnPlanParams = z.infer<typeof timeline.turnPlanUpdated>;
export type TurnChanges = z.infer<typeof timeline.turnChanges>;
export type TurnChangesParams = z.infer<typeof timeline.turnChangesUpdated>;
export type TurnRetry = z.infer<typeof timeline.turnRetry>;
export type TurnRetryParams = z.infer<typeof timeline.turnRetryUpdated>;

export type ToolCallParams = z.infer<typeof requests.toolCallParams>;
export type ServerRequestResolvedParams = z.infer<typeof requests.serverRequestResolved>;

/** Whether an item is one of the kinds whose text streams as item/agentMessage/delta: a harness's own plan in words too. */
export const isTextItem = (item: TimelineItem): item is TextSegmentItem | AgentMessageItem | PlanItem => item.type === "textSegment" || item.type === "agentMessage" || item.type === "plan";
export const isPlanItem = (item: TimelineItem): item is PlanItem => item.type === "plan";
export const isReasoningItem = (item: TimelineItem): item is ReasoningItem => item.type === "reasoning";
export const isCommandItem = (item: TimelineItem): item is CommandExecutionItem => item.type === "commandExecution";
export const isSegmentItem = (item: TimelineItem): item is TextSegmentItem => item.type === "textSegment";
/** A plan its harness proposes (CONV-PROPOSAL-01): an item of its own in Codex, a stretch of the reply that says so in the other harnesses. */
export const isProposal = (item: TimelineItem): item is PlanItem | TextSegmentItem =>
  (isPlanItem(item) || (isSegmentItem(item) && item.plan === true && item.superseded === null)) && item.text.trim() !== "";
// A check of type alone does not narrow an item: an item of a kind the window does not know has a type of any string. These guards do.
export const isUserMessageItem = (item: TimelineItem): item is UserMessageItem => item.type === "userMessage";
export const isContextItem = (item: TimelineItem): item is ContextItem => item.type === "context";
export const isSessionHandoffItem = (item: TimelineItem): item is SessionHandoffItem => item.type === "sessionHandoff";
export const isQuestionItem = (item: TimelineItem): item is QuestionItem => item.type === "question";
export const isNoticeItem = (item: TimelineItem): item is NoticeItem => item.type === "notice";
