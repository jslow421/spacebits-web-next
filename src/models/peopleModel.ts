export interface PeopleInSpaceModel {
	update_time?: string;
	people: PersonInSpace[];
}

export interface PersonInSpace {
	name: string;
	craft?: string;
	agency?: string;
	nationality?: string;
	/** Career total in whole days, including the current flight, as of update_time. */
	days_in_space?: number;
	/** RFC 3339 launch time of the current flight. */
	launched_at?: string;
}
