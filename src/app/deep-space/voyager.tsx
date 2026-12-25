const stars = [
	[30, 93, 1], [46, 235, 1.4], [65, 54, 1.3], [90, 181, 0.8], [98, 282, 1.4],
	[105, 110, 1], [122, 207, 1], [144, 42, 0.8], [155, 151, 1.2], [157, 291, 1],
	[177, 85, 1.5], [204, 31, 1], [210, 260, 1.3], [227, 169, 0.8], [244, 292, 1.1],
	[252, 50, 0.9], [279, 234, 1.6], [293, 303, 0.9], [305, 62, 1.6], [331, 29, 0.8],
	[344, 254, 1], [377, 67, 1.1], [380, 288, 0.9], [400, 40, 1.1], [420, 213, 1.4],
	[433, 104, 1.5], [453, 270, 1.4], [473, 36, 1.5], [488, 80, 1], [508, 228, 1.4],
	[527, 104, 0.8], [541, 49, 1.1], [555, 258, 1], [577, 182, 1.2], [587, 99, 1.3],
];

export default function Voyager() {
	return (
		<svg aria-hidden="true" viewBox="0 0 620 330" className="block w-full">
			<defs>
				<radialGradient id="voyager-halo">
					<stop stopColor="#155173" stopOpacity=".55" />
					<stop offset=".55" stopColor="#103157" stopOpacity=".3" />
					<stop offset="1" stopColor="#071323" stopOpacity="0" />
				</radialGradient>
				<linearGradient id="voyager-wave" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
					<stop stopColor="#5be4ff" stopOpacity=".03" />
					<stop offset=".58" stopColor="#75edff" stopOpacity=".9" />
					<stop offset="1" stopColor="#5be4ff" stopOpacity=".06" />
				</linearGradient>
				<linearGradient id="voyager-rim" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
					<stop stopColor="#ecfbff" />
					<stop offset=".54" stopColor="#819fb5" />
					<stop offset="1" stopColor="#254054" />
				</linearGradient>
				<radialGradient id="voyager-dish" cx=".28" cy=".22" r=".84">
					<stop stopColor="#e1eff5" />
					<stop offset=".38" stopColor="#92b3c9" />
					<stop offset=".76" stopColor="#4a6b86" />
					<stop offset="1" stopColor="#233f59" />
				</radialGradient>
				<linearGradient id="voyager-bus" x1="0" y1="0" x2="1" y2=".9" gradientUnits="objectBoundingBox">
					<stop stopColor="#e0c691" />
					<stop offset=".45" stopColor="#947a4f" />
					<stop offset="1" stopColor="#423b38" />
				</linearGradient>
				<pattern id="voyager-panels" width="5" height="5" patternUnits="userSpaceOnUse">
					<path d="M0 1H5M0 4H5" stroke="#e3eef7" strokeOpacity=".12" />
				</pattern>
			</defs>
			<ellipse cx="346" cy="152" rx="270" ry="153" fill="url(#voyager-halo)" />
			<g fill="#b8e6ff">
				{stars.map(([x, y, radius], index) => (
					<circle key={x} cx={x} cy={y} r={radius} opacity={0.25 + (index % 4) * 0.16} />
				))}
			</g>
			<g fill="none" stroke="#6b94b8" strokeOpacity=".12">
				<path d="M65 276C171 139 383 85 563 107" />
				<path d="M79 297C203 177 419 110 591 145" />
			</g>
			<g transform="rotate(-13 315 166)" fill="none" stroke="url(#voyager-wave)" strokeWidth="1.3">
				<path d="M192 109Q159 156 192 207" opacity=".9" />
				<path d="M165 87Q120 156 165 230" opacity=".75" />
				<path d="M136 64Q76 156 136 255" opacity=".58" />
				<path d="M105 43Q34 156 104 277" opacity=".41" />
				<path d="M74 23Q-10 156 73 292" opacity=".25" />
			</g>
			<g strokeLinejoin="round" strokeLinecap="round">
				<path d="M407 154L549 96L553 99L410 167Z" fill="#284354" stroke="#62889e" />
				<path d="M415 162l6-14 8 8 8-14 8 8 8-14 8 8 8-14 8 7 8-13 8 7 8-13 8 7 8-13 8 6 8-12 8 6" fill="none" stroke="#7c9fb1" strokeWidth=".8" />
				<path d="M545 96l17-8 7 2-5 7-16 6Z" fill="#688097" stroke="#a4c4d3" />
				<path d="M403 178L531 240L529 244L397 190Z" fill="#38586c" stroke="#82a9bf" />
				<path d="M409 183l5 14 9-7 5 14 9-7 5 14 9-7 5 14 9-7 5 14 9-7 5 14 9-7 5 13 9-6 4 12 9-5" fill="none" stroke="#7c9fb1" strokeWidth=".8" />
				<path d="M527 238l14 6-1 6-15-4Z" fill="#9ab6c6" />
				<path d="M382 121l28-12 26 15-1 35-23 18-32-16-9-17Z" fill="url(#voyager-bus)" stroke="#c6b489" />
				<path d="M407 126l5 51 23-18 1-35-26-15Z" fill="#63533f" />
				<path d="M412 129l18-7-1 22-15 8Z" fill="url(#voyager-panels)" stroke="#948069" />
				<path d="M379 162l29-5 13 12-5 29-24 14-23-10-6-24Z" fill="url(#voyager-bus)" stroke="#d1ba88" />
				<path d="M394 179l27-10-5 29-24 14Z" fill="#504335" stroke="#8b7455" />
				<path d="M397 181l19-7-3 18-17 11Z" fill="url(#voyager-panels)" stroke="#8b7455" />
				<path d="M381 190l-27 75m25-80-33 73" stroke="#7a9daf" fill="none" />
				<path d="M344 250l11 4-8 25-14-5Z" fill="#646f76" stroke="#a4b5bb" />
				<path d="M338 257l14 5m-16 0 14 5m-16 0 14 5m-16 0 14 5" stroke="#bdd5de" strokeWidth="1.6" />
				<path d="M298 77C356 67 402 107 402 164 401 214 358 249 304 240L310 210 310 95Z" fill="#334c61" stroke="#8ca9bd" />
				<path d="M318 80c38 3 60 37 69 63m-68 94c34-4 57-24 67-47m-64 49 49-26m-46-30 73-21" fill="none" stroke="#91adbe" strokeOpacity=".48" />
				<ellipse cx="310" cy="159" rx="54" ry="87" transform="rotate(-24 310 159)" fill="url(#voyager-dish)" stroke="url(#voyager-rim)" strokeWidth="3" />
				<g fill="none" stroke="#d2e9f4" strokeOpacity=".32">
					<ellipse cx="309" cy="158" rx="43" ry="73" transform="rotate(-24 309 158)" />
					<ellipse cx="308" cy="157" rx="31" ry="56" transform="rotate(-24 308 157)" />
					<path d="M274 90L342 227M258 142L353 176M276 191L332 105" />
				</g>
				<ellipse cx="308" cy="157" rx="11" ry="16" transform="rotate(-23 308 157)" fill="#344f65" stroke="#c1dce8" />
				<path d="M279 110L266 149 290 194M266 149l43 10m-43-10 54-15" stroke="#def7ff" strokeWidth="1.3" fill="none" />
				<path d="M264 144l6 10-23 9-5-7Z" fill="#bbcbd5" stroke="#e2f3fa" />
				<circle cx="242" cy="160" r="2.5" fill="#a7f7ff" />
			</g>
		</svg>
	);
}
