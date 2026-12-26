import { availableProduct, hourMs, isEarlierForecast, type Geomagnetic } from "@/app/space-weather/feed";
import {
	describeKp, formatKp, getCurrentConditions, getLocalNight, getNightOutlook, kpKindLabels,
} from "@/app/space-weather/outlook";
import WeatherTime, { WeatherWindow } from "@/app/space-weather/WeatherTime";
import FeedRetry from "@/components/FeedRetry";
import { useSpaceWeather } from "@/components/useSpaceFeed";
import { SunIcon } from "@heroicons/react/24/outline";
import TonightSection from "./TonightSection";
import { restOfNight } from "./when";

const outlookSource = "https://www.swpc.noaa.gov/products/3-day-geomagnetic-forecast";

function Outlook({ geomagnetic, now }: { geomagnetic: Geomagnetic; now: number }) {
	const night = getLocalNight(now);
	const { underWay, ...rest } = restOfNight(now, night);
	const { peak, coverage } = getNightOutlook(geomagnetic, rest);
	const span = underWay ? "the rest of tonight" : "tonight";
	if (!peak) return <p className="text-sm text-slate-300">NOAA’s forecast doesn’t cover {span}.</p>;

	const start = Date.parse(peak.startsAtUtc);
	return (
		<div className="space-y-1">
			<p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
				{coverage === "full" ? `Peak for ${span}` : "Peak in the hours forecast"}
			</p>
			<p className="flex items-center gap-2 text-3xl font-semibold tracking-tight tabular-nums">
				Kp {formatKp(peak.kp)}
				{peak.noaaScale && <span className="rounded border border-amber-200/30 px-1.5 py-0.5 text-xs font-semibold text-amber-200">{peak.noaaScale}</span>}
			</p>
			<p className="font-medium text-slate-200">{describeKp(peak)}</p>
			<p className="text-sm/6 text-slate-400">
				{kpKindLabels[peak.kind]} for <WeatherWindow start={start} end={start + geomagnetic.periodHours * hourMs} />
			</p>
			{coverage === "partial" && (
				<p className="text-sm font-medium text-amber-200">The forecast covers only part of {span}.</p>
			)}
		</div>
	);
}

export default function AuroraSection({ now }: { now: number | undefined }) {
	const { data, isLoading, error, retry, retryAt } = useSpaceWeather();
	const loading = !error && (now === undefined || (isLoading && !data));
	const geomagnetic = availableProduct(data?.geomagnetic, now);
	const aurora = availableProduct(data?.aurora, now);
	const conditions = geomagnetic && now !== undefined ? getCurrentConditions(geomagnetic, now) : undefined;
	const observed = conditions?.observed;
	const needsRetry = error || (!loading && !isLoading && (!aurora || !geomagnetic));

	return (
		<TonightSection title="Aurora outlook" subtitle="NOAA space weather" icon={SunIcon}
			href="/space-weather" linkLabel="View aurora maps & outlook"
		>
			{loading ? (
				<p role="status" className="text-sm text-slate-400">Loading space weather…</p>
			) : (
				<>
					{geomagnetic && now !== undefined ? (
						<Outlook geomagnetic={geomagnetic} now={now} />
					) : (
						<p role="status" className="text-sm text-slate-300">
							{data?.geomagnetic ? "The last geomagnetic forecast has expired." : "The geomagnetic forecast is unavailable."}
						</p>
					)}
					<div className="space-y-1 border-t border-white/10 pt-3 text-sm text-slate-300">
						{observed && (
							<p>
								Latest observation: Kp {formatKp(observed.kp)}, period starting <WeatherTime timestamp={observed.startsAtUtc} />
								{conditions?.delayed && <span className="ml-2 text-amber-200">Delayed</span>}
							</p>
						)}
						<p>
							{aurora ? (
								<>
									Short-term aurora map: {isEarlierForecast(aurora, now!) ? "earlier forecast" : "forecast"} for{" "}
									<WeatherTime timestamp={aurora.forecastTimeUtc} />
								</>
							) : data?.aurora ? "The short-term aurora map has expired." : "The short-term aurora map is unavailable."}
						</p>
					</div>
				</>
			)}
			{needsRetry && <div className="text-sm"><FeedRetry retry={retry} retryAt={retryAt} now={now} /></div>}
			<p className="text-sm/6 text-slate-400">
				Kp rates how disturbed Earth’s magnetic field is, from 0 to 9, for the whole planet. It doesn’t say whether
				aurora can be seen from where you are.{" "}
				<a href={outlookSource} className="font-medium text-cyan-300 hover:underline">NOAA SWPC forecast</a>
			</p>
		</TonightSection>
	);
}
