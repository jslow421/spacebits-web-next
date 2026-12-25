import land from "@/components/land.json";
import { useEffect, useMemo, useRef } from "react";
import type { AuroraGrid } from "./feed";
import {
	decodeGrid, edgeLatitude, gridIndex, mapCenter, mapRadius, mapSize,
	project, summarizeHemisphere, unproject, type Hemisphere,
} from "./polar";

const bands = [
	{ label: "0", min: 0, color: [14, 25, 40] },
	{ label: "1–19", min: 1, color: [25, 89, 91] },
	{ label: "20–39", min: 20, color: [71, 185, 141] },
	{ label: "40–59", min: 40, color: [172, 233, 136] },
	{ label: "60–79", min: 60, color: [248, 219, 111] },
	{ label: "80–100", min: 80, color: [255, 145, 127] },
];

const colors = Array.from({ length: 101 }, (_, value) =>
	bands.findLast(({ min }) => value >= min)!.color,
);

function drawMap(context: CanvasRenderingContext2D, values: Uint8Array, hemisphere: Hemisphere) {
	const pixels = context.createImageData(mapSize, mapSize);
	for (let y = 0; y < mapSize; y++) {
		for (let x = 0; x < mapSize; x++) {
			const point = unproject(x + 0.5, y + 0.5, hemisphere);
			if (!point) continue;
			const value = values[gridIndex(point.latitude, point.longitude)];
			const [red, green, blue] = colors[value];
			pixels.data.set([red, green, blue, 255], (y * mapSize + x) * 4);
		}
	}
	context.putImageData(pixels, 0, 0);

	context.save();
	context.beginPath();
	context.arc(mapCenter, mapCenter, mapRadius, 0, 2 * Math.PI);
	context.clip();
	context.beginPath();

	for (const ring of land) {
		for (const [index, [longitude, latitude]] of ring.entries()) {
			const { x, y } = project(latitude, longitude, hemisphere);
			const previous = ring[index - 1];
			// The land polygons close at the date line and south pole for the flat map.
			const dateLine = previous && Math.abs(previous[0]) === 180 && Math.abs(longitude) === 180;
			const southPole = previous && previous[1] === -90 && latitude === -90;
			if (!previous || dateLine || southPole) context.moveTo(x, y);
			else context.lineTo(x, y);
		}
	}

	context.strokeStyle = "#08121c";
	context.lineWidth = 2.2;
	context.stroke();
	context.strokeStyle = "#e0f3ff";
	context.lineWidth = 0.8;
	context.stroke();
	context.restore();
}

function MapGrid({ hemisphere }: { hemisphere: Hemisphere }) {
	const north = hemisphere === "north";
	const gridEdge = mapCenter - mapRadius;
	return (
		<svg aria-hidden="true" viewBox={`0 0 ${mapSize} ${mapSize}`} className="absolute inset-0 size-full">
			<g fill="none" stroke="#b5d3e1" strokeOpacity=".4">
				{[45, 60, 75, edgeLatitude].map((latitude) => (
					<circle key={latitude} cx={mapCenter} cy={mapCenter} r={(90 - latitude) / (90 - edgeLatitude) * mapRadius} />
				))}
				<path d={`M${gridEdge} ${mapCenter}h${2 * mapRadius} M${mapCenter} ${gridEdge}v${2 * mapRadius}`} strokeDasharray="3 5" />
			</g>
			<circle cx={mapCenter} cy={mapCenter} r="3" fill="#e7fcff" stroke="#091321" />
			<g fontSize="13" textAnchor="middle" fill="#c5d7e4" dominantBaseline="middle">
				<text x={mapCenter} y="22">180°</text>
				<text x={mapCenter} y={mapSize - 20}>0°</text>
				<text x="20" y={mapCenter}>{north ? "90°W" : "90°E"}</text>
				<text x={mapSize - 20} y={mapCenter}>{north ? "90°E" : "90°W"}</text>
			</g>
		</svg>
	);
}

function PolarMap({ values, hemisphere }: { values: Uint8Array; hemisphere: Hemisphere }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const summary = useMemo(() => summarizeHemisphere(values, hemisphere), [values, hemisphere]);
	const north = hemisphere === "north";

	useEffect(() => {
		const context = canvas.current?.getContext("2d");
		if (context) drawMap(context, values, hemisphere);
	}, [values, hemisphere]);

	return (
		<figure className="min-w-0 rounded-xl border border-white/10 bg-[#0a1321] p-4 sm:p-5">
			<h3 className="text-base font-semibold text-slate-100 sm:text-lg">{north ? "Northern hemisphere" : "Southern hemisphere"}</h3>
			<div aria-hidden="true" className="relative mx-auto max-w-[400px]">
				<canvas ref={canvas} width={mapSize} height={mapSize} className="block size-full" />
				<MapGrid hemisphere={hemisphere} />
			</div>
			<figcaption className="text-sm/6 text-slate-300">
				{summary.lowestLatitude === undefined
					? "No modeled activity within the map."
					: <>Peak OVATION value <strong className="text-slate-100">{summary.peak}%</strong>. Activity reaches {summary.lowestLatitude}°{north ? "N" : "S"}.</>}
				{summary.peak > 0 && (
					<details className="mt-2">
						<summary className="w-fit cursor-pointer rounded-sm text-emerald-200 hover:underline">Model values by longitude</summary>
						<dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
							{summary.sectors.map(({ label, peak }) => (
								<div key={label} className="flex flex-wrap justify-between gap-x-2">
									<dt>{label}</dt><dd className="tabular-nums">{peak}% peak</dd>
								</div>
							))}
						</dl>
					</details>
				)}
			</figcaption>
		</figure>
	);
}

export default function AuroraMaps({ grid }: { grid: AuroraGrid }) {
	const values = useMemo(() => decodeGrid(grid), [grid]);
	return (
		<>
			<div className="mt-5 grid gap-4 md:grid-cols-2">
				<PolarMap values={values} hemisphere="north" />
				<PolarMap values={values} hemisphere="south" />
			</div>
			<div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-300">
				<p className="font-semibold text-slate-200">OVATION model value (%)</p>
				<ul className="flex flex-wrap gap-x-3 gap-y-2">
					{bands.map(({ label, color }) => (
						<li key={label} className="flex items-center gap-1.5 tabular-nums">
							<span aria-hidden="true" className="size-3 rounded-sm ring-1 ring-white/25" style={{ backgroundColor: `rgb(${color.join(" ")})` }} />
							{label}
						</li>
					))}
				</ul>
			</div>
			<p className="mt-2 text-sm/6 text-slate-400">Each map extends from the geographic pole to 30° latitude. Rings mark 75°, 60° and 45°.</p>
		</>
	);
}
