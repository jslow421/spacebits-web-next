import { useEffect, useState } from "react";

// Leave the time blank during the static export and initial hydration.
export function useClock() {
	const [now, setNow] = useState<number>();
	useEffect(() => {
		const tick = () => setNow(Date.now());
		tick();
		const timer = window.setInterval(tick, 1000);
		return () => window.clearInterval(timer);
	}, []);
	return now;
}
