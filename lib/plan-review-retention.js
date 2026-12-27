import { randomUUID } from "node:crypto";
//#region lib/types/plan-review-retention.js
const name = "model-switch-plan-review";
const inject = ["tools"];
const PLAN_REVIEW_PENDING = "PLAN_REVIEW_PENDING";
const DUPLICATE_MESSAGE = "exit_plan_mode is unavailable while the user is reviewing the previously submitted plan. Do not resubmit it; wait for the user's approval or feedback.";
const PENDING_ACK = "Plan submitted to the user for review. The review is still pending; this is not an approval or a rejection. Do not call exit_plan_mode again. Wait for the approval or feedback delivered in a later message.";
const PENDING_NOTICE_TEXT = "The plan was submitted to the user for review and the review card is still pending. The user is reviewing it now. Do not call exit_plan_mode again or resubmit the plan while this review is pending; wait for the user's approval or feedback, which will arrive in a later message. Continue only read-only work that does not change the plan.";
const APPROVED_TEXT = "Plan approved by the user. Plan mode is exiting or has exited. Execute the approved plan starting with your next step. Do not submit that plan for review again.";
const REJECTED_PREFIX = "The user chose to keep planning. Plan mode remains active; revise the plan and present the revised plan for review when ready.";
/**
* How long the retained path waits for the official execution to settle before
* it narrates an already observed decision itself.
*
* A detached execution can outlive every hook that would finalize it (the
* nested PTC program that owned the call may never settle). The decision is
* already the user's, so it must reach the model either way; this is the bound
* on waiting for the official path to do it.
*/
const DECISION_DELIVERY_TIMEOUT_MS = 3e3;
/** The question id the official plan mode asks and answers under. */
const REVIEW_ID = "plan-review";
/** The approve label the official plan mode declares. */
const DEFAULT_APPROVE_LABEL = "Approve";
const PLAN_REVIEW_HISTORY_LIMIT = 16;
const planReviewRetentionStatus = {
	active: false,
	opening: 0,
	pending: 0,
	approved: 0,
	rejected: 0,
	dismissed: 0,
	blocked: 0,
	last: []
};
function resetPlanReviewRetentionStatus() {
	planReviewRetentionStatus.active = false;
	planReviewRetentionStatus.opening = 0;
	planReviewRetentionStatus.pending = 0;
	planReviewRetentionStatus.approved = 0;
	planReviewRetentionStatus.rejected = 0;
	planReviewRetentionStatus.dismissed = 0;
	planReviewRetentionStatus.blocked = 0;
	planReviewRetentionStatus.last = [];
}
function notice(text, summary, kind = "plugin:model-switch") {
	return {
		id: randomUUID(),
		role: "user",
		content: [{
			type: "text",
			text
		}],
		source: {
			kind,
			form: "notice",
			summary
		}
	};
}
/**
* A failure label that never carries the failure's free-form text.
*
* The official rejection error embeds the user's own feedback in its message,
* and this status object is published through the plugin diagnostics endpoint.
* Only the machine-readable name and code may travel there.
* @param value - a thrown value or an official tool error envelope.
* @returns a short `name/code` label, or `error` when neither is present.
*/
function failureLabel(value) {
	const record = value !== null && typeof value === "object" ? value : void 0;
	const info = record?.["info"];
	const infoRecord = info !== null && typeof info === "object" ? info : void 0;
	const name = typeof record?.["name"] === "string" && record["name"] !== "" ? record["name"] : void 0;
	const code = typeof record?.["code"] === "string" && record["code"] !== "" ? record["code"] : void 0;
	const infoName = typeof infoRecord?.["name"] === "string" && infoRecord["name"] !== "" ? infoRecord["name"] : void 0;
	const infoCode = typeof infoRecord?.["code"] === "string" && infoRecord["code"] !== "" ? infoRecord["code"] : void 0;
	const label = [name ?? infoName, code ?? infoCode].filter((item) => item !== void 0).join("/");
	return label === "" ? "error" : label;
}
/** Structural compatibility with the official asking waterfall. */
function isPlanReviewRequest(request, review) {
	if (request?.agent !== review.agent || !Array.isArray(request.questions) || request.questions.length !== 1) return false;
	const question = request.questions[0];
	return question?.intent?.kind === "plan-review" && question.intent.callId === review.parentCallId;
}
/**
* Read the review verdict exactly the way the official plan-mode execute step does.
*
* That rule is the contract every review UI answers under: a rejecting answer
* arrives either as the decline label **or as free-form feedback alone**
* (`selected: []` plus `custom`), and only one selected approve label **without**
* any custom text approves. Requiring exactly one selected label therefore
* dropped a typed rejection on the floor: the decision was never recorded, the
* retained review was finalized as dismissed, and the model was never told
* anything.
*
* @param raw - the answer batch the asking waterfall resolved with.
* @param approveLabel - the label this request declared as approving.
* @returns the verdict, with the user's feedback when they typed any.
*/
function reviewAnswer(raw, approveLabel = DEFAULT_APPROVE_LABEL) {
	const items = Array.isArray(raw?.answers) ? raw.answers.filter((item) => item?.id === REVIEW_ID) : [];
	const item = items.length === 1 ? items[0] : void 0;
	const selected = Array.isArray(item?.selected) ? item.selected : [];
	const custom = typeof item?.custom === "string" ? item.custom : "";
	if (selected.length === 1 && selected[0] === approveLabel && item?.custom === void 0) return {
		verdict: "approved",
		feedback: ""
	};
	return {
		verdict: "rejected",
		feedback: custom
	};
}
function textResult(message, error = false) {
	return error ? {
		isError: true,
		error: {
			message,
			info: {
				name: "PlanReviewPendingError",
				code: PLAN_REVIEW_PENDING
			}
		},
		content: [{
			type: "text",
			text: "Error: " + message
		}]
	} : {
		isError: false,
		value: { approved: false }
	};
}
/** The narration one decided review sends to the model. */
function decisionNotice(review) {
	if (review.decision === "approved") return {
		state: "approved",
		message: notice(APPROVED_TEXT, "Plan approved — execute the reviewed plan")
	};
	const feedback = review.feedback?.trim() ? " User feedback: " + review.feedback : "";
	return {
		state: "rejected",
		message: notice(REJECTED_PREFIX + feedback, "Plan review kept planning — user feedback")
	};
}
/** Install the standalone host row. Returns an idempotent disposer for tests/unload. */
function installPlanReviewRetention(ctx, options = {}) {
	const decisionDeliveryTimeoutMs = options.decisionDeliveryTimeoutMs ?? 3e3;
	const api = ctx;
	const reviews = /* @__PURE__ */ new WeakMap();
	const ackExecutions = /* @__PURE__ */ new WeakSet();
	const live = /* @__PURE__ */ new Set();
	const watchdogTimers = /* @__PURE__ */ new Set();
	let disposed = false;
	const observe = (review, outcome, detail) => {
		const entry = {
			at: (/* @__PURE__ */ new Date()).toISOString(),
			sessionId: review.agent.session.id ?? null,
			parentCallId: review.parentCallId,
			outcome,
			...detail === void 0 ? {} : { detail: detail.slice(0, 200) }
		};
		planReviewRetentionStatus.last.push(entry);
		if (planReviewRetentionStatus.last.length > 16) planReviewRetentionStatus.last.splice(0, planReviewRetentionStatus.last.length - 16);
		api.logger?.[outcome === "duplicate-blocked" || outcome === "failed" ? "warn" : "debug"]?.("model-switch: plan review " + outcome + " (session=" + String(entry.sessionId) + ", call=" + review.parentCallId + ")" + (detail === void 0 ? "" : ": " + detail));
	};
	const wake = (review, message) => {
		if (review.agent.status === "running") review.agent.steer(message);
		else review.agent.followup(message);
	};
	const settle = (review, state) => {
		if (review.settled) return;
		review.settled = true;
		live.delete(review);
		if (review.state === "pending" || review.state === "deciding") planReviewRetentionStatus.pending = Math.max(0, planReviewRetentionStatus.pending - 1);
		review.state = state;
		if (reviews.get(review.session) === review) reviews.delete(review.session);
	};
	/**
	* Publish one already observed decision.
	*
	* Idempotent by construction: the first caller settles the review and every
	* later caller returns without counting or narrating again. Only the retained
	* path narrates, because the opening path hands the official result straight
	* back to the model — narrating there too would say it twice.
	* @param review - the review holding the decision.
	* @returns whether this call published it.
	*/
	const deliver = (review) => {
		if (review.settled || review.decision === void 0) return false;
		const { state, message } = decisionNotice(review);
		try {
			const retained = review.retained;
			settle(review, state);
			planReviewRetentionStatus[state] += 1;
			if (retained) wake(review, message);
			observe(review, state);
			return true;
		} catch (error) {
			settle(review, "failed");
			observe(review, "failed", "decision delivery failed: " + failureLabel(error));
			return false;
		}
	};
	/**
	* Narrate an observed decision the official execution never settled.
	*
	* A detached call can keep the official promise pending forever; the reply is
	* the user's either way, so this bounded fallback publishes it and records
	* that it, not the official path, delivered it.
	* @param review - the review whose decision is already recorded.
	*/
	const scheduleDetachedDelivery = (review) => {
		if (disposed) return;
		const handle = {};
		handle.timer = setTimeout(() => {
			if (handle.timer !== void 0) watchdogTimers.delete(handle.timer);
			if (disposed || !deliver(review)) return;
			observe(review, "decision-delivered-detached");
		}, decisionDeliveryTimeoutMs);
		handle.timer.unref?.();
		watchdogTimers.add(handle.timer);
	};
	const removeExecute = api.on("tools/execute", async (exec, next) => {
		if (exec.name !== "exit_plan_mode" || exec.parent === void 0 || exec.agent === void 0) return next();
		const prior = reviews.get(exec.agent.session);
		if (prior !== void 0 && (prior.state === "opening" || prior.state === "pending" || prior.state === "deciding")) {
			planReviewRetentionStatus.blocked += 1;
			observe(prior, "duplicate-blocked", "previous review is still pending");
			return textResult(DUPLICATE_MESSAGE, true);
		}
		let markRequested;
		const requested = new Promise((resolve) => {
			markRequested = resolve;
		});
		const review = {
			agent: exec.agent,
			session: exec.agent.session,
			parentCallId: exec.callId ?? "unknown",
			state: "opening",
			controller: new AbortController(),
			requested,
			markRequested,
			noticeDelivered: false,
			approveLabel: DEFAULT_APPROVE_LABEL,
			retained: false,
			settled: false
		};
		reviews.set(review.session, review);
		live.add(review);
		planReviewRetentionStatus.opening += 1;
		const signalBefore = exec.signal;
		if (signalBefore !== void 0) exec.signal = AbortSignal.any([signalBefore, review.controller.signal]);
		const original = next();
		const finalizeOriginal = (result, lateError) => {
			if (review.decision !== void 0) deliver(review);
			else if (review.state === "opening") {
				settle(review, "failed");
				planReviewRetentionStatus.opening = Math.max(0, planReviewRetentionStatus.opening - 1);
				observe(review, "failed", result?.isError ? failureLabel(result.error) : "official execution ended before asking");
			} else if (review.state === "pending" || review.state === "deciding") {
				settle(review, "dismissed");
				planReviewRetentionStatus.dismissed += 1;
				observe(review, "dismissed");
			} else if (lateError !== void 0) observe(review, "late-cleanup", failureLabel(lateError));
		};
		original.then((result) => finalizeOriginal(result), (error) => finalizeOriginal(void 0, error));
		const first = await Promise.race([original.then((result) => ({
			kind: "result",
			result
		}), (error) => ({
			kind: "error",
			error
		})), requested.then(() => ({ kind: "asked" }))]);
		if (first.kind === "result") return first.result;
		if (first.kind === "error") throw first.error;
		review.state = "pending";
		review.retained = true;
		planReviewRetentionStatus.opening = Math.max(0, planReviewRetentionStatus.opening - 1);
		planReviewRetentionStatus.pending += 1;
		ackExecutions.add(exec);
		observe(review, "pending");
		return {
			isError: false,
			value: { approved: false }
		};
	}, { prepend: true });
	const removePost = api.on("tools/post-execute", async (exec, _result, next) => {
		const decision = await next();
		if (!ackExecutions.has(exec) || decision?.kind !== "accept") return decision;
		if (Object.hasOwn(decision, "value")) return decision;
		return {
			...decision,
			content: [{
				type: "text",
				text: PENDING_ACK
			}]
		};
	}, { prepend: true });
	const removeQuestions = api.on("user-questions/request", async (request, next) => {
		const agent = request?.agent;
		const review = agent === void 0 ? void 0 : reviews.get(agent.session);
		if (review === void 0 || review.state !== "opening" || !isPlanReviewRequest(request, review)) return next();
		const declared = request.questions[0]?.intent?.approve;
		if (typeof declared === "string" && declared !== "") review.approveLabel = declared;
		review.markRequested();
		const answer = next();
		return Promise.resolve(answer).then((raw) => {
			review.raw = raw;
			const verdict = reviewAnswer(raw, review.approveLabel);
			if (review.state === "opening" || review.state === "pending" || review.state === "deciding") {
				review.state = "deciding";
				review.decision = verdict.verdict;
				review.feedback = verdict.feedback;
				if (verdict.verdict === "approved") try {
					api.get("planMode")?.set(agent, false);
				} catch (error) {
					observe(review, "state-sync-failed", failureLabel(error));
				}
				scheduleDetachedDelivery(review);
			}
			return raw;
		});
	}, { prepend: true });
	const removePreStep = api.on("agent/pre-step", async (payload, next) => {
		const decision = await next();
		if (decision?.kind === "reject") return decision;
		const session = payload?.agent?.session;
		const review = session === void 0 ? void 0 : reviews.get(session);
		if (review === void 0 || review.state !== "pending" || review.noticeDelivered) return decision;
		review.noticeDelivered = true;
		return {
			...decision,
			kind: decision?.kind ?? "enter",
			messages: [...Array.isArray(decision?.messages) ? decision.messages : [], notice(PENDING_NOTICE_TEXT, "Plan pending user review")]
		};
	}, { prepend: true });
	const wasActive = planReviewRetentionStatus.active;
	planReviewRetentionStatus.active = true;
	return () => {
		if (disposed) return;
		disposed = true;
		for (const timer of watchdogTimers) clearTimeout(timer);
		watchdogTimers.clear();
		for (const dispose of [
			removeExecute,
			removePost,
			removeQuestions,
			removePreStep
		]) try {
			dispose();
		} catch {}
		for (const review of [...live]) try {
			review.controller.abort(/* @__PURE__ */ new Error("model-switch plan-review retention unloaded"));
		} catch {}
		live.clear();
		if (!wasActive) planReviewRetentionStatus.active = false;
	};
}
function apply(ctx) {
	const dispose = installPlanReviewRetention(ctx);
	ctx.effect(() => dispose);
}
//#endregion
export { APPROVED_TEXT, DECISION_DELIVERY_TIMEOUT_MS, DEFAULT_APPROVE_LABEL, DUPLICATE_MESSAGE, PENDING_ACK, PENDING_NOTICE_TEXT, PLAN_REVIEW_HISTORY_LIMIT, PLAN_REVIEW_PENDING, REJECTED_PREFIX, REVIEW_ID, apply, failureLabel, inject, installPlanReviewRetention, isPlanReviewRequest, name, planReviewRetentionStatus, resetPlanReviewRetentionStatus, reviewAnswer };
