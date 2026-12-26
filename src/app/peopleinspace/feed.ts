import type { PeopleInSpaceModel, PersonInSpace } from "@/models/peopleModel";

// The collector runs every two hours and keeps its last good snapshot when the source fails.
export const staleAfterMs = 6 * 60 * 60 * 1000;

// Someone is always aboard a station, so an empty list means bad data.
export function isPeopleFeed(data: unknown): data is PeopleInSpaceModel {
	const people = (data as PeopleInSpaceModel | null | undefined)?.people;
	return Array.isArray(people) && people.length > 0
		&& people.every((person) => typeof person?.name === "string" && person.name.trim() !== "");
}

export function craftName({ craft }: PersonInSpace) {
	return typeof craft === "string" && craft.trim() ? craft : "Unknown";
}

// The feed sends "2026-12-26 03:05:23 +0000", which not every browser can parse as it stands.
const updateTimePattern = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)? ?(?:Z|UTC|([+-]\d{2}):?(\d{2}))$/;

export function parseUpdateTime(value: unknown) {
	if (typeof value !== "string") return;
	const match = value.trim().match(updateTimePattern);
	if (!match) return;
	const [, date, time, offsetHours, offsetMinutes] = match;
	const offset = offsetHours ? `${offsetHours}:${offsetMinutes}` : "Z";
	const timestamp = Date.parse(`${date}T${time}${offset}`);
	return Number.isFinite(timestamp) ? timestamp : undefined;
}

export function isStale(updatedAt: number, now: number) {
	return now - updatedAt > staleAfterMs;
}

const updateTimeFormat = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "UTC",
});

export function formatUpdateTime(timestamp: number) {
	return `${updateTimeFormat.format(timestamp)} UTC`;
}
