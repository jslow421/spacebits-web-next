import { outdatedSince } from "@/components/launches";

// Shown beside upcoming launches, and only once the schedule is out of date.
export default function LaunchDataAge({ collectedAt, now, className, announce = true }: {
	collectedAt: string | undefined;
	now: number | undefined;
	className?: string;
	// Turned off where a page shows the warning twice, so that screen readers announce it once.
	announce?: boolean;
}) {
	const outdated = now === undefined ? undefined : outdatedSince(collectedAt, now);
	if (!outdated) return null;

	return (
		<p role={announce ? "status" : undefined} className={`text-sm text-amber-200 ${className ?? ""}`}>
			Launch data last updated <time dateTime={outdated.iso}>{outdated.text}</time>. Times may have changed.
		</p>
	);
}
