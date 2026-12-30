// Hand-made rows in the shape of GET /upcoming-launches.
export const uuid = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

export const codes = {
	go: { id: 1, name: "Go for Launch", abbrev: "Go" },
	tbd: { id: 2, name: "To Be Determined", abbrev: "TBD" },
	hold: { id: 5, name: "On Hold", abbrev: "Hold" },
	tbc: { id: 8, name: "To Be Confirmed", abbrev: "TBC" },
};

export const precision = (id) => ({ id, name: "", abbrev: "" });

export const updatedAt = "2026-12-26T12:00:00Z";
export const now = Date.parse("2026-12-26T12:05:00Z");

const bare = {
	mission: null, provider: null, vehicle: null, pad: null, location: null, orbit: null, mission_description: null,
	status: null, net_precision: null, liftoff_at: null, window_start: null, window_end: null, probability: null,
	weather_concerns: null,
};

// A confirmed flight.
export function confirmed(number = 1, net = "2026-12-28T09:44:00Z", changes = {}) {
	return {
		id: uuid(number),
		name: `Falcon 9 Block 5 | Mission ${number}`,
		mission: `Mission ${number}`,
		provider: "SpaceX",
		vehicle: "Falcon 9 Block 5",
		pad: "Space Launch Complex 4E",
		location: "Vandenberg SFB, CA, USA",
		orbit: "Low Earth Orbit",
		mission_description: "A batch of satellites.",
		status: codes.go,
		net_precision: precision(1),
		net,
		liftoff_at: net,
		window_start: net,
		window_end: net,
		probability: null,
		weather_concerns: null,
		...changes,
	};
}

// A flight without a confirmed time.
export function tentative(number, net, status = codes.tbd, precisionId = 7, changes = {}) {
	return { ...bare, id: uuid(number), name: `Tentative ${number}`, net, status, net_precision: precision(precisionId), ...changes };
}

export const snapshot = (launches = [confirmed()], at = updatedAt) => ({ updated_at: at, launches });
