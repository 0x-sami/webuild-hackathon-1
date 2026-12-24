// How many club ideas one student can have in at once.
export const MAX_IDEAS = 3;

// Most characters each text may have, chosen so it still fits where it is shown. The server
// enforces them too.
export const LIMITS = {
	title: 28,
	location: 30,
	summary: 90,
	details: 400,
	clubName: 30,
	about: 200,
	hostRole: 24,
	message: 500,
	why: 500,
	experience: 300,
	idea: 500,
	achievement: 60,
	achievementDetails: 300,
};
