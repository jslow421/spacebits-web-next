import { statusLabel } from "@/components/launches";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";

export default function LaunchStatus({ launch, className }: { launch: UpcomingLaunch; className?: string }) {
	const tone = launch.status === 1 ? "text-cyan-300" : "text-amber-200";
	return (
		<p className={`font-medium ${tone} ${className ?? ""}`}>
			<span className="sr-only">Status: </span>
			{statusLabel(launch)}
		</p>
	);
}
