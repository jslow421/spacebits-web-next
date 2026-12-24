"use client";

import { Configuration } from "@/.configuration";
import type { NearEarthObjects } from "@/models/neoModel";
import type { UpcomingLaunches } from "@/models/upcomingLaunchModel";
import axios from "axios";
import { useEffect, useState } from "react";

function useSpaceFeed<T>(url: string, hasResults: (data: T) => boolean, enabled: boolean) {
	const [attempt, setAttempt] = useState(0);
	const [response, setResponse] = useState<{ attempt: number; data?: T }>();

	useEffect(() => {
		if (!enabled) return;

		const controller = new AbortController();

		async function load() {
			try {
				const { data } = await axios.get<T>(url, {
					headers: {
						"content-type": "application/json",
						"x-api-key": Configuration.API_KEY,
					},
					signal: controller.signal,
					timeout: 15000,
				});

				if (!controller.signal.aborted) {
					setResponse({ attempt, data: hasResults(data) ? data : undefined });
				}
			} catch {
				if (!controller.signal.aborted) setResponse({ attempt });
			}
		}

		void load();
		return () => controller.abort();
	}, [url, hasResults, enabled, attempt]);

	const current = enabled && response?.attempt === attempt ? response : undefined;

	return {
		data: current?.data,
		isLoading: enabled && !current,
		error: Boolean(current && current.data === undefined),
		retry: () => setAttempt((previous) => previous + 1),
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
