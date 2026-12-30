import { formatUtc, isStale } from "@/components/launches";

// When the schedule was collected. The wording, not only the colour, says when that is too long ago.
export default function LaunchDataAge({ updatedAt, now, className }: {
	updatedAt: string | undefined;
	now: number | undefined;
	className?: string;
}) {
	if (!updatedAt) return null;
	const stale = now !== undefined && isStale(updatedAt, now);

	return (
		<p className={`text-xs ${stale ? "text-amber-200" : "text-slate-400"} ${className ?? ""}`}>
			Schedule updated <time dateTime={updatedAt}>{formatUtc(Date.parse(updatedAt))}</time>
			{stale && " · Out of date"}
		</p>
	);
}
