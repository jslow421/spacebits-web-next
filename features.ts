export class Features {
	static readonly isNeoEnabled = true;
	static readonly isUpcomingLaunchesEnabled = true;
	static readonly isPeopleInSpaceEnabled = true;
	static readonly isDeepSpaceEnabled = true;
	static readonly isIssEnabled = true;
	static readonly isSpaceWeatherEnabled = true;
	static readonly isLaunchResultsEnabled = true;
	static readonly isTonightEnabled = true;

	static readonly available = {
		neo: "neo",
		upcomingLaunches: "upcomingLaunches",
		peopleInSpace: "peopleInSpace",
		deepSpace: "deepSpace",
		iss: "iss",
		spaceWeather: "spaceWeather",
		launchResults: "launchResults",
		tonight: "tonight",
	};

	static isEnabled(feature: string): boolean {
		const isInDev = process.env.REACT_APP_IS_IN_DEV === "true";

		if (isInDev) {
			return true;
		}

		switch (feature) {
			case this.available.neo:
				return Features.isNeoEnabled;
			case this.available.upcomingLaunches:
				return Features.isUpcomingLaunchesEnabled;
			case this.available.peopleInSpace:
				return Features.isPeopleInSpaceEnabled;
			case this.available.deepSpace:
				return Features.isDeepSpaceEnabled;
			case this.available.iss:
				return Features.isIssEnabled;
			case this.available.spaceWeather:
				return Features.isSpaceWeatherEnabled;
			case this.available.launchResults:
				return Features.isLaunchResultsEnabled;
			case this.available.tonight:
				return Features.isTonightEnabled;
			default:
				return false;
		}
	}
}
