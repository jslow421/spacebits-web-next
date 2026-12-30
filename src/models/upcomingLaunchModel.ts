// GET /upcoming-launches, from Launch Library 2. Rows are checked one by one, so they arrive as unknown.
export type UpcomingLaunchesFeed = {
	// When the schedule was collected, in RFC 3339 UTC.
	updated_at: string;
	launches: unknown[];
};

// A row that passed validation. Times are in milliseconds, and anything missing or unusable is left out.
export type UpcomingLaunch = {
	id: string;
	name: string;
	// "No earlier than". Good for ordering and coarse dates, never for a countdown.
	net: number;
	mission?: string;
	provider?: string;
	vehicle?: string;
	pad?: string;
	location?: string;
	orbit?: string;
	description?: string;
	// Launch Library status and NET precision IDs.
	status?: number;
	precision?: number;
	// The confirmed time, and what is only known alongside it.
	liftoff?: number;
	window?: { start: number; end: number };
	probability?: number;
	weatherConcerns?: string;
};

// GET /upcomingLaunches, from RocketLaunch.Live. Only read to resolve links shared with its numeric IDs.
export type LegacyLaunchesFeed = {
	collected_at?: string;
	launches: { result: LegacyLaunch[] };
};

export type LegacyLaunch = {
	id: number;
	name?: string;
	date_str?: string;
	t0?: string | null;
	win_open?: string | null;
	vehicle?: { name?: string };
	provider?: { name?: string };
	pad?: { name?: string; location?: { name?: string } };
};
