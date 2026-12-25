"use client";

import { useSyncExternalStore } from "react";
import { locationError, type Coordinates } from "./location";

type Observer = {
	coordinates?: Coordinates;
	locating?: boolean;
	message?: string;
};

const empty: Observer = {};
let observer = empty;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
}

function update(next: Observer) {
	observer = next;
	for (const listener of listeners) listener();
}

export function setCoordinates(coordinates: Coordinates) {
	update({ coordinates });
}

export function clearLocation() {
	update(empty);
}

export function requestLocation() {
	if (!navigator.geolocation) {
		update({ coordinates: observer.coordinates, message: "Device location is unavailable. Enter your coordinates to find passes." });
		return;
	}
	const pending = { coordinates: observer.coordinates, locating: true };
	update(pending);
	navigator.geolocation.getCurrentPosition(
		({ coords }) => {
			if (observer === pending) setCoordinates({ latitude: coords.latitude, longitude: coords.longitude });
		},
		({ code }) => {
			if (observer === pending) update({ coordinates: pending.coordinates, message: locationError(code) });
		},
		{ timeout: 12_000 },
	);
}

export function useObserver() {
	return useSyncExternalStore(subscribe, () => observer, () => empty);
}
