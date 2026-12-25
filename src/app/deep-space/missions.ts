import type { SpacecraftId } from "@/components/deepSpace";

type Mission = {
	name: string;
	nasaUrl: string;
	milestones: { date: string; label: string; url?: string }[];
};

const interstellarMission = "https://science.nasa.gov/mission/voyager/interstellar-mission/";

export const missions: Record<SpacecraftId, Mission> = {
	"voyager-1": {
		name: "Voyager 1",
		nasaUrl: "https://science.nasa.gov/mission/voyager/voyager-1/",
		milestones: [
			{ date: "1977-09-05", label: "Launched from Cape Canaveral" },
			{ date: "1979-03-05", label: "Flew past Jupiter" },
			{ date: "2012-08-25", label: "Became the first spacecraft to enter interstellar space", url: interstellarMission },
		],
	},
	"voyager-2": {
		name: "Voyager 2",
		nasaUrl: "https://science.nasa.gov/mission/voyager/voyager-2/",
		milestones: [
			{ date: "1977-08-20", label: "Launched from Cape Canaveral" },
			{ date: "1989-08-25", label: "Flew past Neptune" },
			{ date: "2018-11-05", label: "Crossed into interstellar space", url: interstellarMission },
		],
	},
	"new-horizons": {
		name: "New Horizons",
		nasaUrl: "https://science.nasa.gov/mission/new-horizons/",
		milestones: [
			{ date: "2006-01-19", label: "Launched from Cape Canaveral" },
			{ date: "2015-07-14", label: "Flew past Pluto and its moons" },
			{ date: "2019-01-01", label: "Flew past the Kuiper Belt object Arrokoth" },
		],
	},
};
