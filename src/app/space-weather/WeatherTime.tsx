import { formatLocalTime } from "./outlook";

export default function WeatherTime({ timestamp }: { timestamp: string | number }) {
	const milliseconds = typeof timestamp === "number" ? timestamp : Date.parse(timestamp);
	return <time dateTime={new Date(milliseconds).toISOString()}>{formatLocalTime(milliseconds)}</time>;
}

export function WeatherWindow({ start, end }: { start: number; end: number }) {
	return <><WeatherTime timestamp={start} /> <span aria-hidden="true">–</span><span className="sr-only">to</span> <WeatherTime timestamp={end} /></>;
}
