// Everything Lea is told with each question. `null` means nobody filled it in, so that she can say so
// instead of guessing. The names of the people behind an event are left out: they have no business being
// sent to a language model.
const known = (text) => text?.trim() || null;
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const weekday = (date) =>
{
	const day = new Date(`${date}T00:00`);
	return Number.isNaN(day.getTime()) ? null : day.toLocaleDateString("en-GB", { weekday: "long" });
};

function localNow(now)
{
	const two = (number) => String(number).padStart(2, "0");
	const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
	return `${weekday(date)} ${date} ${two(now.getHours())}:${two(now.getMinutes())}`;
}

function describeEvent({ id, club, event, hosts }, joined, now)
{
	const [date, time] = event.start.split("T");
	// Without a time, an event lasts until the end of its day.
	const passed = date ? new Date(`${date}T${time ?? "23:59"}`) < now : null;
	return {
		id,
		title: event.title,
		club: known(club.name),
		date: known(date),
		weekday: date ? weekday(date) : null,
		time: known(time),
		alreadyPassed: passed,
		place: known(event.location),
		summary: known(event.summary),
		details: known(event.details),
		peopleListed: hosts.length,
		studentHasTicket: joined.includes(id),
	};
}

// Clubs have no page of their own to fill in; what is known about them is written on their posters.
function describeClubs(clubs, posters)
{
	return [...new Set(clubs.map(({ club }) => club))].map((name) =>
	{
		const own = posters.filter(({ club }) => same(club.name, name));
		const about = [...new Set(own.flatMap(({ club }) => [known(club.description), known(club.about)]).filter(Boolean))];
		return {
			id: name,
			name,
			about: about.join(" ") || null,
			communities: clubs.filter(({ club }) => club === name).map((community) => community.name),
			events: own.map(({ event }) => event.title),
		};
	});
}

function describeUser({ name, login, campus, admin, club, settings }, requests)
{
	return {
		name,
		login,
		campus: known(campus),
		settings,
		// Admins see other people's requests, which are not Lea's business.
		...(admin ? { admin: true, managesClub: club } : { clubRequests: requests.map(({ club: asked, status }) => ({ club: asked, status })) }),
	};
}

export function leaContext({ user, loaded, clubs, posters, requests, joined, general, now = new Date() })
{
	return {
		now: localNow(now),
		user: describeUser(user, requests),
		clubs: loaded ? describeClubs(clubs, posters) : null,
		events: loaded ? posters.map((poster) => describeEvent(poster, joined, now)) : null,
		communities: loaded ? [
			{ id: general.room, name: general.name, club: null },
			...clubs.map(({ room, name, club }) => ({ id: room, name, club })),
		] : null,
	};
}
