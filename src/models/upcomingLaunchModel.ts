export interface UpcomingLaunches {
	date: string | undefined;
	// When the backend last fetched the schedule, in RFC 3339 UTC.
	collected_at?: string;
	launches: Launches;
}

export interface Launches {
	count: number;
	last_page: number;
	limit: number;
	result: Result[];
	total: number;
	valid_auth: boolean;
}

export interface Result {
	cospar_id: string;
	date_str: string;
	id: number;
	launch_description: string;
	mission_description: string;
	missions: Mission[];
	modified: string;
	name: string;
	pad: Pad;
	provider: Provider;
	quick_text: unknown;
	slug: string;
	sort_date: string;
	suborbital: boolean;
	t0: string | null;
	tags: Tag[];
	vehicle: Vehicle;
	weather_condition: string | null;
	weather_icon: string | null;
	weather_summary: string | null;
	weather_temp: number | null;
	weather_updated: string | null;
	weather_wind_mph: number | null;
	win_close: string | null;
	win_open: string | null;
}

export interface Mission {
	description: string;
	id: number;
	name: string;
}

export interface Pad {
	id: number;
	location: Location;
	name: string;
}

export interface Location {
	country: string;
	id: number;
	name: string;
	slug: string;
	state: string;
	state_name: string;
}

export interface Provider {
	id: number;
	name: string;
	slug: string;
}

export interface Tag {
	id: number;
	text: string;
}

export interface Vehicle {
	company_id: number;
	id: number;
	name: string;
	pad: unknown;
	slug: string;
}
