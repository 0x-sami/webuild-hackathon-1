// Where someone was in the app, so that a refresh brings them back there. Only for this tab, and until they log out.
const KEY = "clubhub.place";

export function savedPlace(user)
{
	try
	{
		const place = JSON.parse(sessionStorage.getItem(KEY));
		return place?.user === user ? place : {};
	}
	catch { return {}; }
}

export function savePlace(user, place)
{
	try { sessionStorage.setItem(KEY, JSON.stringify({ user, ...place })); }
	catch { /* Storage can be blocked; a refresh then starts from the beginning. */ }
}

export function forgetPlace()
{
	try { sessionStorage.removeItem(KEY); }
	catch { /* Nothing was stored either. */ }
}
