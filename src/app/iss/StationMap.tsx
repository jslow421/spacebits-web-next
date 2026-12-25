import land from "@/components/land.json";
import { useMemo } from "react";
import { formatAge, minute, nasaTrajectory, segmentAt, type IssFeed, type TimedSegment, utcMillis } from "./feed";
import { groundTrack, positionAt, project } from "./track";
import styles from "./tracker.module.css";

const landPath = land.map((ring) => `M${ring.map(([longitude, latitude]) => project(longitude, latitude)
	.map((coordinate) => coordinate.toFixed(2)).join(",")).join("L")}Z`).join("");
const longitudeLines = [-120, -60, 0, 60, 120];
const latitudeLines = [-60, -30, 0, 30, 60];
const trackOffsets = [-45, -30, -15, 15, 30, 45];
const timeFormat = new Intl.DateTimeFormat("en", {
	timeZone: "UTC", dateStyle: "medium", timeStyle: "short",
});
const distanceFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function utc(time: string) {
	return <time dateTime={time}>{timeFormat.format(utcMillis(time))} UTC</time>;
}

function coordinate(value: number, negative: string, positive: string) {
	return `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
}

export default function StationMap({
	data, now, segment, segments, older,
}: { data: IssFeed; now: number; segment: TimedSegment; segments: TimedSegment[]; older: boolean }) {
	const trackTime = Math.floor(now / 15_000) * 15_000;
	const track = useMemo(() => groundTrack(segments, trackTime), [segments, trackTime]);
	const position = positionAt(segment, now);
	if (!position) return null;
	const [x, y] = project(position.longitude, position.latitude);
	const waypoints = trackOffsets.map((offset) => {
		const time = now + offset * minute;
		const covered = segmentAt(segments, time);
		return { offset, position: covered ? positionAt(covered, time) : undefined };
	});

	return (
		<figure aria-labelledby="ground-track-heading" className={styles.panel}>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<h2 id="ground-track-heading" className="text-xl font-semibold tracking-tight">Station ground track</h2>
				<span className={older ? styles.older : styles.estimate}>{older ? "Older trajectory" : "NASA estimate"}</span>
			</div>
			<svg aria-hidden="true" className={styles.world} viewBox="0 0 720 360">
				<path d={landPath} className={styles.land} />
				{longitudeLines.map((line) => (
					<line key={line} x1={project(line, 0)[0]} x2={project(line, 0)[0]} y1="0" y2="360" className={styles.grid} />
				))}
				{latitudeLines.map((line) => (
					<line key={line} x1="0" x2="720" y1={project(0, line)[1]} y2={project(0, line)[1]} className={styles.grid} />
				))}
				{track.past.map((path, index) => <path key={index} d={path} className={styles.past} />)}
				{track.future.map((path, index) => <path key={index} d={path} className={styles.future} />)}
				<circle cx={x} cy={y} r="11" className={styles.halo} />
				<circle cx={x} cy={y} r="5" className={styles.station} />
			</svg>
			<figcaption>
				<ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
					<li className={styles.stationKey}>ISS position</li>
					<li className={styles.pastKey}>Previous 45 min</li>
					<li className={styles.futureKey}>Next 45 min</li>
				</ul>
				<dl className="mt-5 grid gap-3 border-y border-white/10 py-4 sm:grid-cols-2">
					<div>
						<dt className="text-xs text-slate-400">Estimated coordinates</dt>
						<dd className="mt-1 font-medium tabular-nums">
							{coordinate(position.latitude, "S", "N")}, {coordinate(position.longitude, "W", "E")}
						</dd>
					</div>
					<div>
						<dt className="text-xs text-slate-400">Altitude above WGS84</dt>
						<dd className="mt-1 font-medium tabular-nums">{distanceFormat.format(position.altitudeKm)} km</dd>
					</div>
				</dl>
				<details className="mt-3 text-sm text-slate-300">
					<summary className={`w-fit cursor-pointer ${styles.link}`}>Ground track coordinates</summary>
					<dl className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-2">
						{waypoints.map(({ offset, position }) => (
							<div key={offset} className="flex flex-wrap justify-between gap-x-3">
								<dt>{Math.abs(offset)} min {offset < 0 ? "ago" : "ahead"}</dt>
								<dd className="font-medium tabular-nums">
									{position ? `${coordinate(position.latitude, "S", "N")}, ${coordinate(position.longitude, "W", "E")}`
										: "Outside coverage"}
								</dd>
							</div>
						))}
					</dl>
				</details>
				<p className="mt-3 text-sm leading-relaxed text-slate-300">
					<a href={nasaTrajectory} className={styles.link}>NASA trajectory</a> issued {utc(data.sourceGeneratedAtUtc)}
					{" "}({formatAge(now - utcMillis(data.sourceGeneratedAtUtc))}). Forecast extends to {utc(data.validUntilUtc)}.
				</p>
				<p className="mt-1 text-xs leading-relaxed text-slate-400">
					The map shows up to 45 minutes on either side of the current estimate. Gaps mark missing trajectory coverage.
				</p>
			</figcaption>
		</figure>
	);
}
