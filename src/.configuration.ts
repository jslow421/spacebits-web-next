/**
 * Configuration class for the application.
 */
export class Configuration {
	static readonly API_KEY = "9Qr0KgdEeX8HJtutvYnXh1kzPez4JeED3CBMJDJe";
	static readonly BASE_URL = "https://api.spacebits.net";
	static readonly PEOPLE_IN_SPACE_URL = `${this.BASE_URL}/people`;
	static readonly UPCOMING_LAUNCHES_URL = `${this.BASE_URL}/upcoming-launches`;
	// The previous schedule, for links that carry its numeric IDs.
	static readonly LEGACY_UPCOMING_LAUNCHES_URL = `${this.BASE_URL}/upcomingLaunches`;
	static readonly LAUNCH_RESULTS_URL = `${this.BASE_URL}/launch-results`;
	static readonly NEO_URL = `${this.BASE_URL}/neo`;
	static readonly DEEP_SPACE_URL = `${this.BASE_URL}/deep-space`;
	static readonly ISS_URL = `${this.BASE_URL}/iss`;
	static readonly SPACE_WEATHER_URL = `${this.BASE_URL}/space-weather`;
}
