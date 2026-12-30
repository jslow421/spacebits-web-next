"use client";

import { Configuration } from "@/.configuration";
import { isIssFeed, type IssFeed } from "@/app/iss/feed";
import { isPeopleFeed } from "@/app/peopleinspace/feed";
import { isWeatherFeed, type WeatherFeed } from "@/app/space-weather/feed";
import { isDeepSpaceFeed, type DeepSpaceFeed } from "@/components/deepSpace";
import { isLaunchResultsFeed, type LaunchResultsFeed } from "@/components/launchResults";
import { isUpcomingLaunchesFeed } from "@/components/launches";
import { isLegacyLaunchesFeed } from "@/components/legacyLaunches";
import type { NearEarthObjects } from "@/models/neoModel";
import type { PeopleInSpaceModel } from "@/models/peopleModel";
import type { LegacyLaunchesFeed, UpcomingLaunchesFeed } from "@/models/upcomingLaunchModel";
import axios from "axios";
import { useEffect, useState, useSyncExternalStore } from "react";

// Retain a 503 cooldown across client-side navigation between a card and its page.
const unavailableUntil = new Map<string, number>();
// The last good body of the feeds that have to survive a failure on another page.
const lastGood = new Map<string, unknown>();

function useSpaceFeed<T>(
	url: string,
	hasResults: (data: T) => boolean,
	enabled: boolean,
	{
		needsApiKey = true, refreshOnRetry = false, retryAfterSeconds = 0, retainOnRetry = false,
		keepAcrossPages = false, refreshMs = 0,
	} = {},
) {
	const [attempt, setAttempt] = useState(0);
	const [response, setResponse] = useState<{ attempt: number; data?: T; retryAt?: number; failed?: boolean }>();

	useEffect(() => {
		if (!enabled) return;

		const controller = new AbortController();
		let timer: ReturnType<typeof setTimeout> | undefined;
		// Several things can ask for a newer copy at once, and none of them should restart a request in flight.
		let settled = false;
		function refresh() {
			if (!settled) return;
			settled = false;
			setAttempt((previous) => previous + 1);
		}
		function refreshIfVisible() {
			if (document.visibilityState === "visible") refresh();
		}

		// A retry for one missing weather product must leave its valid sibling visible.
		function fail(retryAt?: number) {
			setResponse((previous) => ({ attempt, failed: true, retryAt, data: retainOnRetry ? previous?.data : undefined }));
		}

		async function load() {
			const retryAt = unavailableUntil.get(url);
			if (retryAt && retryAt > Date.now()) {
				fail(retryAt);
				return;
			}
			try {
				const { data } = await axios.get<T>(url, {
					headers: needsApiKey
						? { "content-type": "application/json", "x-api-key": Configuration.API_KEY }
						: undefined,
					params: refreshOnRetry && attempt > 0 ? { retry: `${Date.now()}-${attempt}` } : undefined,
					signal: controller.signal,
					timeout: 15000,
				});

				if (!controller.signal.aborted) {
					if (hasResults(data)) {
						if (keepAcrossPages) lastGood.set(url, data);
						setResponse({ attempt, data });
					} else fail();
				}
			} catch (error) {
				if (controller.signal.aborted) return;
				if (retryAfterSeconds && axios.isAxiosError(error) && error.response?.status === 503) {
					const retryAt = Date.now() + retryAfterSeconds * 1000;
					unavailableUntil.set(url, retryAt);
					fail(retryAt);
				} else {
					fail();
				}
			}
		}

		void load().then(() => {
			settled = true;
			if (refreshMs && !controller.signal.aborted) timer = setTimeout(refresh, refreshMs);
		});
		if (refreshMs) {
			window.addEventListener("online", refresh);
			document.addEventListener("visibilitychange", refreshIfVisible);
		}
		return () => {
			controller.abort();
			clearTimeout(timer);
			if (refreshMs) {
				window.removeEventListener("online", refresh);
				document.removeEventListener("visibilitychange", refreshIfVisible);
			}
		};
	}, [
		url, hasResults, enabled, needsApiKey, refreshOnRetry, retryAfterSeconds, retainOnRetry, keepAcrossPages, refreshMs,
		attempt,
	]);

	const current = enabled && response?.attempt === attempt ? response : undefined;

	const kept = response?.data ?? (keepAcrossPages ? lastGood.get(url) as T | undefined : undefined);

	return {
		data: enabled && retainOnRetry ? kept : current?.data,
		isLoading: enabled && !current,
		error: Boolean(current?.failed),
		// The latest answer, which stays put while the next request runs.
		lastFailed: enabled && Boolean(response?.failed),
		lastRetryAt: response?.retryAt,
		retryAt: current?.retryAt,
		retry: () => {
			if (!current?.retryAt || Date.now() >= current.retryAt) setAttempt((previous) => previous + 1);
		},
	};
}

function hasObjects(data: NearEarthObjects) {
	return Array.isArray(data?.data?.near_earth_objects);
}

export function useNeo(enabled = true) {
	return useSpaceFeed(Configuration.NEO_URL, hasObjects, enabled);
}

export function useDeepSpace(enabled = true) {
	return useSpaceFeed<DeepSpaceFeed>(Configuration.DEEP_SPACE_URL, isDeepSpaceFeed, enabled, {
		needsApiKey: false,
		refreshOnRetry: true,
	});
}

const publicForecast = { needsApiKey: false, refreshOnRetry: true, retryAfterSeconds: 60 };

export function useIss(enabled = true) {
	return useSpaceFeed<IssFeed>(Configuration.ISS_URL, isIssFeed, enabled, publicForecast);
}

export function useSpaceWeather(enabled = true) {
	return useSpaceFeed<WeatherFeed>(Configuration.SPACE_WEATHER_URL, isWeatherFeed, enabled, { ...publicForecast, retainOnRetry: true });
}

export function usePeople(enabled = true) {
	return useSpaceFeed<PeopleInSpaceModel>(Configuration.PEOPLE_IN_SPACE_URL, isPeopleFeed, enabled, publicForecast);
}

export function useLaunchResults(enabled = true) {
	return useSpaceFeed<LaunchResultsFeed>(Configuration.LAUNCH_RESULTS_URL, isLaunchResultsFeed, enabled, publicForecast);
}

function subscribeToConnection(onChange: () => void) {
	window.addEventListener("online", onChange);
	window.addEventListener("offline", onChange);
	return () => {
		window.removeEventListener("online", onChange);
		window.removeEventListener("offline", onChange);
	};
}

// Responses are cacheable for five minutes, so asking more often would change nothing.
export const scheduleRefreshMs = 5 * 60 * 1000;

export function useLaunches(enabled = true) {
	const feed = useSpaceFeed<UpcomingLaunchesFeed>(Configuration.UPCOMING_LAUNCHES_URL, isUpcomingLaunchesFeed, enabled, {
		...publicForecast, retainOnRetry: true, keepAcrossPages: true, refreshMs: scheduleRefreshMs,
	});
	const online = useSyncExternalStore(subscribeToConnection, () => window.navigator.onLine, () => true);

	return {
		data: feed.data,
		isLoading: enabled && !feed.data && !feed.lastFailed,
		failed: feed.lastFailed,
		// Asking again after a failure.
		checking: feed.lastFailed && feed.isLoading,
		offline: !online,
		retryAt: feed.lastRetryAt,
		retry: () => {
			if (!feed.isLoading) feed.retry();
		},
	};
}

export function useLegacyLaunches() {
	return useSpaceFeed<LegacyLaunchesFeed>(Configuration.LEGACY_UPCOMING_LAUNCHES_URL, isLegacyLaunchesFeed, true);
}
