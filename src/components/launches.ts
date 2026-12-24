import type { Result } from "@/models/upcomingLaunchModel";

// A date without a time (or an explicit time zone) can't drive a UTC countdown.
export function launchTimestamp(launch: Result): number {
	if (!/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(launch.t0)) return NaN;
	return Date.parse(launch.t0);
}

export function upcoming(launches: Result[], now: number): Result[] {
	return launches.filter((launch) => {
		const timestamp = launchTimestamp(launch);
		return !Number.isFinite(timestamp) || timestamp >= now;
	});
}

export function launchTitle(launch: Result): string {
	const name = launch.name?.trim();
	if (name && name.toUpperCase() !== "TBD") return name;

	const provider = launch.provider?.name?.trim();
	return provider ? `${provider} mission` : "Mission TBD";
}

const utcTime = new Intl.DateTimeFormat("en-GB", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: "UTC",
});

export function launchTime(launch: Result): string {
	const timestamp = launchTimestamp(launch);
	return Number.isFinite(timestamp) ? `${utcTime.format(timestamp)} UTC` : "Time TBD";
}
