import { randomUUID } from "node:crypto";
//#region lib/types/plan-review-retention.js
/**
* Retain official plan-review cards when a nested PTC exit_plan_mode call
* outlives its run_code program. Only public Cordis/tool seams are used.
*/
const name = "model-switch-plan-review";
const inject = ["tools"];
const PLAN_REVIEW_PENDING = "PLAN_REVIEW_PENDING";
const DUPLICATE_MESSAGE = "exit_plan_mode is unavailable while the user is reviewing the previously submitted plan. Do not resubmit it; wait for the user's approval or feedback.";
const PENDING_ACK = "Plan submitted to the user for review. The review is still pending; this is not an approval or a rejection. Do not call exit_plan_mode again. Wait for the approval or feedback delivered in a later message.";
const PENDING_NOTICE_TEXT = "The plan was submitted to the user for review and the review card is still pending. The user is reviewing it now. Do not call exit_plan_mode again or resubmit the plan while this review is pending; wait for the user's approval or feedback, which will arrive in a later message. Continue only read-only work that does not change the plan.";
const APPROVED_TEXT = "Plan approved by the user. Plan mode is exiting or has exited. Execute the approved plan starting with your next step. Do not submit that plan for review again.";
const REJECTED_PREFIX = "The user chose to keep planning. Plan mode remains active; revise the plan and present the revised plan for review when ready.";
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
/** Structural compatibility with the official asking waterfall. */
function isPlanReviewRequest(request, review) {
	if (request?.agent !== review.agent || !Array.isArray(request.questions) || request.questions.length !== 1) return false;
	const question = request.questions[0];
	return question?.intent?.kind === "plan-review" && question.intent.callId === review.parentCallId;
}
/** Extract only the review verdict; free-form feedback is never logged. */
function reviewAnswer(raw) {
	const item = raw?.answers?.length === 1 ? raw.answers[0] : void 0;
	if (item?.id !== "plan-review" || !Array.isArray(item.selected) || item.selected.length !== 1) return void 0;
	if (item.selected[0] === "Approve" && item.custom === void 0) return {
		verdict: "approved",
		feedback: ""
	};
	return {
		verdict: "rejected",
		feedback: typeof item.custom === "string" ? item.custom : ""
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
/** Install the standalone host row. Returns an idempotent disposer for tests/unload. */
function installPlanReviewRetention(ctx) {
	const api = ctx;
	const reviews = /* @__PURE__ */ new WeakMap();
	const ackExecutions = /* @__PURE__ */ new WeakSet();
	const live = /* @__PURE__ */ new Set();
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
	const deliver = (review, state, message) => {
		try {
			settle(review, state);
			planReviewRetentionStatus[state] += 1;
			wake(review, message);
			observe(review, state);
		} catch (error) {
			settle(review, "failed");
			observe(review, "failed", "decision delivery failed: " + (error instanceof Error ? error.message : String(error)));
		}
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
			settled: false
		};
		reviews.set(review.session, review);
		live.add(review);
		planReviewRetentionStatus.opening += 1;
		const signalBefore = exec.signal;
		if (signalBefore !== void 0) exec.signal = AbortSignal.any([signalBefore, review.controller.signal]);
		const original = next();
		const finalizeOriginal = (result, lateError) => {
			if (review.decision === "approved") deliver(review, "approved", notice(APPROVED_TEXT, "Plan approved — execute the reviewed plan"));
			else if (review.decision === "rejected") {
				const feedback = review.feedback?.trim() ? " User feedback: " + review.feedback : "";
				deliver(review, "rejected", notice(REJECTED_PREFIX + feedback, "Plan review kept planning — user feedback"));
			} else if (review.state === "opening") {
				settle(review, "failed");
				planReviewRetentionStatus.opening = Math.max(0, planReviewRetentionStatus.opening - 1);
				observe(review, "failed", result?.isError ? String(result.error?.message ?? "official execution failed") : "official execution ended before asking");
			} else if (review.state === "pending" || review.state === "deciding") {
				settle(review, "dismissed");
				planReviewRetentionStatus.dismissed += 1;
				observe(review, "dismissed");
			} else if (lateError !== void 0) observe(review, "late-cleanup", lateError instanceof Error ? lateError.message : String(lateError));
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
		review.markRequested();
		const answer = next();
		return Promise.resolve(answer).then((raw) => {
			review.raw = raw;
			const verdict = reviewAnswer(raw);
			if (verdict !== void 0 && (review.state === "opening" || review.state === "pending")) {
				review.state = "deciding";
				review.decision = verdict.verdict;
				review.feedback = verdict.feedback;
				if (verdict.verdict === "approved") try {
					api.get("planMode")?.set(agent, false);
				} catch (error) {
					observe(review, "state-sync-failed", error instanceof Error ? error.message : String(error));
				}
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
export { APPROVED_TEXT, DUPLICATE_MESSAGE, PENDING_ACK, PENDING_NOTICE_TEXT, PLAN_REVIEW_HISTORY_LIMIT, PLAN_REVIEW_PENDING, REJECTED_PREFIX, apply, inject, installPlanReviewRetention, isPlanReviewRequest, name, planReviewRetentionStatus, resetPlanReviewRetentionStatus, reviewAnswer };
