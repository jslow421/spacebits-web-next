export enum RocketType {
	Falcon9 = "Falcon 9",
	FalconHeavy = "Falcon Heavy",
	Ariane5 = "Ariane 5",
	Delta4Heavy = "Delta IV Heavy",
	Soyuz2 = "Soyuz-2",
	SpaceShipTwo = "SpaceShipTwo",
	Alpha = "Alpha",
	Miura1 = "Miura 1",
	Ceres1 = "Ceres-1",
	LongMarch4c = "Long March 4C",
	LongMarch7a = "Long March 7A",
	Kinetica1 = "Kinetica-1",
	NewShepard = "New Shepard",
	Electron = "Electron",
	Generic = "Generic",
}

export function getImageForType(rocket: RocketType): string {
	if (!rocket) {
		return "/rockets/launch.webp";
	}

	switch (rocket) {
		case RocketType.Falcon9:
			return "/rockets/falcon9.jpg";
		case RocketType.FalconHeavy:
			return "/rockets/falcon-heavy.jpg";
		case RocketType.Ariane5:
			return "/rockets/ariane5.jpg";
		case RocketType.Delta4Heavy:
			return "/rockets/delta4heavy.jpg";
		case RocketType.Soyuz2:
			return "/rockets/soyuz2.jpg";
		case RocketType.SpaceShipTwo:
			return "/rockets/spaceshiptwo.jpg";
		case RocketType.Alpha:
			return "/rockets/alpha.png";
		case RocketType.Miura1:
			return "/rockets/miura1.jpg";
		case RocketType.Ceres1:
			return "/rockets/ceres-1.jpg";
		case RocketType.LongMarch4c:
			return "/rockets/longmarch4c.jpg";
		case RocketType.LongMarch7a:
			return "/rockets/longmarch7.jpg";
		case RocketType.Kinetica1:
			return "/rockets/kinetica1.jpg";
		case RocketType.NewShepard:
			return "/rockets/new_shepard.jpg";
		case RocketType.Electron:
			return "/rockets/electron.jpeg";
		default:
			return "/rockets/launch.webp";
	}
}

// Vehicle names carry variants, such as "Falcon 9 Block 5" or "Firefly Alpha Block 2".
const vehiclePatterns: [RegExp, RocketType][] = [
	[/^Falcon 9\b/, RocketType.Falcon9],
	[/^Falcon Heavy\b/, RocketType.FalconHeavy],
	[/^Ariane 5\b/, RocketType.Ariane5],
	[/^Delta IV Heavy\b/, RocketType.Delta4Heavy],
	[/^Soyuz[- ]2\b/, RocketType.Soyuz2],
	[/^SpaceShipTwo\b/, RocketType.SpaceShipTwo],
	[/^(Firefly )?Alpha\b/, RocketType.Alpha],
	[/^Miura 1\b/, RocketType.Miura1],
	[/^Ceres-1\b/, RocketType.Ceres1],
	[/^Long March 4C\b/, RocketType.LongMarch4c],
	[/^Long March 7A\b/, RocketType.LongMarch7a],
	[/^Kinetica[- ]1\b/, RocketType.Kinetica1],
	[/^New Shepard\b/, RocketType.NewShepard],
	[/^Electron\b/, RocketType.Electron],
];

export function getRocketType(rocketName: string | undefined): RocketType {
	return vehiclePatterns.find(([pattern]) => pattern.test(rocketName ?? ""))?.[1] ?? RocketType.Generic;
}
