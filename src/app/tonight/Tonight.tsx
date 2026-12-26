"use client";

import IssCard from "@/app/iss/IssCard";
import { getLocalNight } from "@/app/space-weather/outlook";
import { WeatherWindow } from "@/app/space-weather/WeatherTime";
import { useClock } from "@/components/useClock";
import { Features } from "~/features";
import AsteroidSection from "./AsteroidSection";
import AuroraSection from "./AuroraSection";
import LaunchSection from "./LaunchSection";
import { passDay } from "./when";

const { available } = Features;
const enabled = Features.isEnabled(available.tonight);
const showIss = Features.isEnabled(available.iss);
const showWeather = Features.isEnabled(available.spaceWeather);
const showLaunches = Features.isEnabled(available.upcomingLaunches);
const showObjects = Features.isEnabled(available.neo);

export default function Tonight() {
	const now = useClock();
	const night = now === undefined ? undefined : getLocalNight(now);

	function passNote(start: number) {
		if (now === undefined || !night) return null;
		return (
			<>
				{start >= night.end && <p className="text-sm text-slate-300">No likely sighting is left tonight.</p>}
				<p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">{passDay(start, now, night)}</p>
			</>
		);
	}

	return (
		<div className="shell py-12 sm:py-16">
			<h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">Tonight</h1>
			{enabled ? (
				<>
					<p className="mt-3 max-w-prose text-base/7 text-slate-400">Space at a glance for the night ahead.</p>
					{night && (
						<p className="mt-2 text-sm font-medium tabular-nums text-slate-200">
							<WeatherWindow start={night.start} end={night.end} />
						</p>
					)}
					<div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
						{showIss && <IssCard now={now} passNote={passNote} />}
						{showWeather && <AuroraSection now={now} />}
						{showLaunches && <LaunchSection now={now} />}
						{showObjects && <AsteroidSection now={now} />}
					</div>
				</>
			) : (
				<p className="mt-3 text-slate-300">The Tonight page is currently unavailable.</p>
			)}
		</div>
	);
}
