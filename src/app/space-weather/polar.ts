import { longitudeCount, type AuroraGrid } from "./feed.ts";

export type Hemisphere = "north" | "south";

export const mapSize = 400;
export const mapCenter = mapSize / 2;
export const mapRadius = 163;
export const edgeLatitude = 30;
const degreesFromPole = 90 - edgeLatitude;
const radians = Math.PI / 180;

const sectors = ["45°W to 45°E", "45°E to 135°E", "135°E to 135°W", "135°W to 45°W"];

// Longitude 0° is at the bottom in both views. East winds in opposite
// directions as seen from outside the two geographic poles.
export function project(latitude: number, longitude: number, hemisphere: Hemisphere) {
	const sign = hemisphere === "north" ? 1 : -1;
	const radius = (90 - latitude * sign) / degreesFromPole * mapRadius;
	const angle = longitude * sign * radians;
	return {
		x: mapCenter + radius * Math.sin(angle),
		y: mapCenter + radius * Math.cos(angle),
	};
}

export function unproject(x: number, y: number, hemisphere: Hemisphere) {
	const dx = x - mapCenter;
	const dy = y - mapCenter;
	const radius = Math.hypot(dx, dy);
	if (radius > mapRadius) return undefined;

	const sign = hemisphere === "north" ? 1 : -1;
	return {
		latitude: sign * (90 - radius / mapRadius * degreesFromPole),
		longitude: Math.atan2(dx, dy) * sign / radians,
	};
}

export function decodeGrid(grid: AuroraGrid) {
	return Uint8Array.from(atob(grid.valuesBase64), (character) => character.charCodeAt(0));
}

export function gridIndex(latitude: number, longitude: number) {
	const wrappedLongitude = ((Math.round(longitude) % longitudeCount) + longitudeCount) % longitudeCount;
	return (Math.round(latitude) + 90) * longitudeCount + wrappedLongitude;
}

export function summarizeHemisphere(values: Uint8Array, hemisphere: Hemisphere) {
	const sign = hemisphere === "north" ? 1 : -1;
	const peakBySector = [0, 0, 0, 0];
	let lowestLatitude: number | undefined;
	for (let latitude = edgeLatitude; latitude <= 90; latitude++) {
		for (let longitude = 0; longitude < longitudeCount; longitude++) {
			const value = values[gridIndex(sign * latitude, longitude)];
			const sector = Math.floor((longitude + 45) / 90) % sectors.length;
			peakBySector[sector] = Math.max(peakBySector[sector], value);
			if (value > 0) lowestLatitude ??= latitude;
		}
	}

	return {
		peak: Math.max(...peakBySector),
		lowestLatitude,
		sectors: sectors.map((label, index) => ({ label, peak: peakBySector[index] })),
	};
}
