export const launchLibraryUrl = "https://thespacedevs.com/llapi";
export const previewCount = 3;

// The collector runs hourly and keeps its last good snapshot when the source fails.
export const staleAfterMs = 3 * 60 * 60 * 1000;

export type LaunchResult = {
	id: string;
	name: string;
	launched_at: string;
	outcome: string;
	mission: string | null;
	provider: string | null;
	vehicle: string | null;
	pad: string | null;
	location: string | null;
	orbit: string | null;
	mission_description: string | null;
	failure_reason: string | null;
};

export type LaunchResultsFeed = {
	updated_at: string;
	launches: unknown[];
};

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

export function isTimestamp(value: unknown): value is string {
	return typeof value === "string"
		&& /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)
		&& Number.isFinite(Date.parse(value));
}

// Optional fields are cleaned up when shown, and an outcome we don't know has its own label.
function isLaunchResult(value: unknown): value is LaunchResult {
	return isRecord(value) && typeof value.id === "string" && value.id !== ""
		&& typeof value.name === "string" && value.name.trim() !== "" && isTimestamp(value.launched_at);
}

// A bad entry is left out. A list with nothing usable in it counts as a bad response.
export function isLaunchResultsFeed(data: unknown): data is LaunchResultsFeed {
	return isRecord(data) && isTimestamp(data.updated_at) && Array.isArray(data.launches)
		&& (data.launches.length === 0 || data.launches.some(isLaunchResult));
}

export function validLaunches(feed: LaunchResultsFeed): LaunchResult[] {
	return feed.launches.filter(isLaunchResult);
}

export type OutcomeKey = "success" | "partial_failure" | "failure" | "in_flight" | "unconfirmed";

export const outcomeLabels: Record<OutcomeKey, string> = {
	success: "Success",
	partial_failure: "Partial failure",
	failure: "Failure",
	in_flight: "In flight",
	unconfirmed: "Unconfirmed",
};

export function launchOutcome(value: unknown): OutcomeKey {
	return typeof value === "string" && Object.hasOwn(outcomeLabels, value) ? value as OutcomeKey : "unconfirmed";
}

export function text(value: unknown) {
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function launchDetails(launch: LaunchResult) {
	const orbit = text(launch.orbit);
	return {
		summary: [text(launch.provider), text(launch.vehicle), orbit === "Unknown" ? "Unknown orbit" : orbit]
			.filter(Boolean).join(" · "),
		site: [text(launch.pad), text(launch.location)].filter(Boolean).join(", "),
		description: text(launch.mission_description),
		failureReason: text(launch.failure_reason),
	};
}

export function isOutOfDate(updatedAt: string, now: number) {
	return now - Date.parse(updatedAt) > staleAfterMs;
}
