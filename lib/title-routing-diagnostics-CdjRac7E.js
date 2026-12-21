const titleRoutingStatus = {
	active: false,
	observed: 0,
	routed: 0,
	failed: 0,
	last: []
};
function recordTitleRoute(entry) {
	titleRoutingStatus.observed += 1;
	if (entry.outcome === "routed") titleRoutingStatus.routed += 1;
	if (entry.outcome === "failed" || entry.outcome === "no-route") titleRoutingStatus.failed += 1;
	titleRoutingStatus.last.push({
		at: (/* @__PURE__ */ new Date()).toISOString(),
		...entry,
		...entry.detail === void 0 ? {} : { detail: entry.detail.slice(0, 240) }
	});
	if (titleRoutingStatus.last.length > 16) titleRoutingStatus.last.splice(0, titleRoutingStatus.last.length - 16);
}
//#endregion
export { titleRoutingStatus as n, recordTitleRoute as t };
