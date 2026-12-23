import { asPerson } from "../lib/account";
import PersonAvatar from "./PersonAvatar";
import { TONAL } from "./Poster";
import PosterTile, { GRID } from "./PosterTile";

function ProfileView({ user, posters, onDetails, onCreate })
{
	const mine = posters.filter((poster) => poster.mine);

	return (
		<div className="px-4 pt-20 pb-32 wide:px-8">
			<h2 className="display text-4xl wide:text-6xl">Profile</h2>
			<section aria-label="Your 42 profile" className="mt-6 flex max-w-2xl overflow-hidden rounded-2xl border border-(--line) bg-(--surface)">
				<PersonAvatar person={asPerson(user)} className="min-h-32 w-28 rounded-none! border-0 border-r text-4xl wide:min-h-40 wide:w-40" />
				<div className="min-w-0 flex-1">
					<p className="border-b border-(--line) px-4 py-3 text-3xl font-semibold tracking-tight wrap-anywhere">{user.login}</p>
					<dl className="grid grid-cols-2 leading-snug font-semibold">
						<div className="min-w-0 px-4 py-3 wrap-anywhere"><dt className="text-sm font-normal text-(--soft-ink)">Name</dt><dd>{user.name}</dd></div>
						<div className="min-w-0 border-l border-(--line) px-4 py-3"><dt className="text-sm font-normal text-(--soft-ink)">Campus</dt><dd>{user.campus ?? "Not given"}</dd></div>
					</dl>
				</div>
			</section>

			<h3 className="display mt-14 text-3xl wide:text-4xl">Your posters</h3>
			{mine.length > 0
				? <ul className={GRID}>{mine.map((poster) => <PosterTile key={poster.id} poster={poster} onDetails={onDetails} />)}</ul>
				: <p className="mt-3 max-w-md text-lg">Running something? Give it a poster with your own photo and colours.</p>}
			<button type="button" onClick={onCreate} className={`${TONAL} mt-4`}>Create a poster</button>
		</div>
	);
}

export default ProfileView;
