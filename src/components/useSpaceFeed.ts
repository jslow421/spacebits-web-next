"use client";

import { Configuration } from "@/.configuration";
import { isIssFeed, type IssFeed } from "@/app/iss/feed";
import { isPeopleFeed } from "@/app/peopleinspace/feed";
import { isWeatherFeed, type WeatherFeed } from "@/app/space-weather/feed";
import { isDeepSpaceFeed, type DeepSpaceFeed } from "@/components/deepSpace";
import { isLaunchResultsFeed, type LaunchResultsFeed } from "@/components/launchResults";
import type { NearEarthObjects } from "@/models/neoModel";
import type { PeopleInSpaceModel } from "@/models/peopleModel";
import type { UpcomingLaunches } from "@/models/upcomingLaunchModel";
import axios from "axios";
import { useEffect, useState } from "react";

// Retain a 503 cooldown across client-side navigation between a card and its page.
const unavailableUntil = new Map<string, number>();

function useSpaceFeed<T>(
	url: string,
	hasResults: (data: T) => boolean,
	enabled: boolean,
	{ needsApiKey = true, refreshOnRetry = false, retryAfterSeconds = 0, retainOnRetry = false } = {},
) {
	const [attempt, setAttempt] = useState(0);
	const [response, setResponse] = useState<{ attempt: number; data?: T; retryAt?: number; failed?: boolean }>();

	useEffect(() => {
		if (!enabled) return;

		const controller = new AbortController();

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
					if (hasResults(data)) setResponse({ attempt, data });
					else fail();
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

		void load();
		return () => controller.abort();
	}, [url, hasResults, enabled, needsApiKey, refreshOnRetry, retryAfterSeconds, retainOnRetry, attempt]);

	const current = enabled && response?.attempt === attempt ? response : undefined;

	return {
		data: enabled && retainOnRetry ? response?.data : current?.data,
		isLoading: enabled && !current,
		error: Boolean(current?.failed),
		retryAt: current?.retryAt,
		retry: () => {
			if (!current?.retryAt || Date.now() >= current.retryAt) setAttempt((previous) => previous + 1);
		},
	};
}

function hasLaunches(data: UpcomingLaunches) {
	return Array.isArray(data?.launches?.result);
}

function hasObjects(data: NearEarthObjects) {
	return Array.isArray(data?.data?.near_earth_objects);
}

export function useLaunches(enabled = true) {
	return useSpaceFeed(Configuration.UPCOMING_LAUNCHES_URL, hasLaunches, enabled);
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
