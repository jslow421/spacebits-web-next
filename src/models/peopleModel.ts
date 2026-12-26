export interface PeopleInSpaceModel {
	update_time?: string;
	people: PersonInSpace[];
}

export interface PersonInSpace {
	name: string;
	craft?: string;
	imgUrl?: string;
	search_string?: string;
}
