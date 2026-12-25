import { MapPinIcon } from "@heroicons/react/24/outline";
import { useState, type FormEvent } from "react";
import { parseCoordinates } from "./location";
import { clearLocation, requestLocation, setCoordinates, useObserver } from "./useObserver";
import styles from "./tracker.module.css";

export default function LocationPanel() {
	const { coordinates, locating, message } = useObserver();
	const [latitude, setLatitude] = useState("");
	const [longitude, setLongitude] = useState("");
	const [invalid, setInvalid] = useState(false);

	function choose(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const submitted = parseCoordinates(latitude, longitude);
		setInvalid(!submitted);
		if (submitted) setCoordinates(submitted);
	}

	function clear() {
		clearLocation();
		setLatitude("");
		setLongitude("");
		setInvalid(false);
	}

	return (
		<section aria-labelledby="iss-location-heading" className={styles.panel}>
			<h2 id="iss-location-heading" className="text-xl font-semibold tracking-tight">Your viewing location</h2>
			<p className="mt-2 text-sm leading-relaxed text-slate-300">
				Find when the ISS may be visible from where you are. Your coordinates stay in this tab.
			</p>
			<button type="button" onClick={requestLocation} disabled={locating}
				className={`mt-4 flex w-fit items-center gap-2 ${styles.primary}`}
			>
				<MapPinIcon aria-hidden className="size-4" />
				{locating ? "Finding location…" : "Use my location"}
			</button>
			{message && <p role="status" className="mt-3 text-sm text-amber-200">{message}</p>}
			<form className="mt-5 border-t border-white/10 pt-4" onSubmit={choose}>
				<p className="text-sm font-semibold">Enter coordinates manually</p>
				<p id="coordinate-help" className="mt-1 text-xs text-slate-400">Use decimal degrees. South and west are negative.</p>
				<div className="mt-3 grid grid-cols-2 gap-3">
					<label className="min-w-0 text-sm">
						Latitude
						<input type="text" required value={latitude} placeholder="41.88"
							autoComplete="off" aria-describedby={invalid ? "coordinate-help coordinate-error" : "coordinate-help"}
							aria-invalid={invalid} className={styles.input} onChange={(event) => setLatitude(event.target.value)} />
					</label>
					<label className="min-w-0 text-sm">
						Longitude
						<input type="text" required value={longitude} placeholder="-87.63"
							autoComplete="off" aria-describedby={invalid ? "coordinate-help coordinate-error" : "coordinate-help"}
							aria-invalid={invalid} className={styles.input} onChange={(event) => setLongitude(event.target.value)} />
					</label>
				</div>
				{invalid && (
					<p id="coordinate-error" role="alert" className="mt-3 text-sm text-amber-200">
						Enter a latitude from −90 to 90 and a longitude from −180 to 180.
					</p>
				)}
				<button type="submit" className={`mt-3 ${styles.secondary}`}>Find passes</button>
			</form>
			{coordinates && (
				<div className="mt-5 border-t border-white/10 pt-4 text-sm text-slate-300">
					<p role="status">
						Using {coordinates.latitude.toFixed(3)}°, {coordinates.longitude.toFixed(3)}°
					</p>
					<button type="button" onClick={clear} className={`mt-2 ${styles.link}`}>Clear location</button>
				</div>
			)}
		</section>
	);
}
