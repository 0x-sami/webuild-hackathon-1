import { useState } from "react";
import { Check, ImagePlus } from "lucide-react";
import { saveClub } from "../lib/clubs";
import { LIMITS } from "../lib/limits";
import { photoUrl, preparePhoto } from "../lib/photos";
import { SEEDS, theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import Field from "./Field";
import FormSheet from "./FormSheet";

const BLANK = { name: "", seed: SEEDS[0], banner: null, logo: false };

// Makes a community for the admin's club, or changes the one it is given.
function ClubEditor({ club, owner, onClose })
{
	const [draft, setDraft] = useState(club ?? BLANK);
	const [problem, setProblem] = useState(null);
	const set = (key) => (value) => setDraft((now) => ({ ...now, [key]: value }));

	const addBanner = async (file) =>
	{
		if (!file) return;
		setProblem(null);
		try { set("banner")(await preparePhoto(file)); }
		catch (error) { setProblem(error.message); }
	};

	return (
		<FormSheet title={club ? "Edit community" : "New community"} seed={draft.seed} submit={club ? "Save changes" : "Create community"} onSubmit={() => saveClub(draft)} onClose={onClose}>
			<div className="relative overflow-hidden rounded-2xl border border-b-0 border-(--line)">
				<ClubBanner key={draft.banner ? photoUrl(draft.banner) : ""} club={owner} banner={draft.banner} logo={draft.logo} />
				<label className="press absolute right-3 bottom-3 flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-(--line) bg-(--surface) px-4 font-semibold focus-within:ring-2 focus-within:ring-(--ink) hover:bg-(--tonal)">
					<ImagePlus size={18} aria-hidden="true" /> {draft.banner ? "Change banner" : "Add a banner"}
					<input type="file" accept="image/*" aria-label="Banner" className="sr-only" onChange={(e) => { addBanner(e.target.files[0]); e.target.value = ""; }} />
				</label>
			</div>
			{problem && <p role="alert" className="font-semibold text-[#B3261E]">{problem}</p>}
			{draft.banner && (
				<label className="flex items-center gap-3 text-sm font-semibold">
					<input type="checkbox" checked={draft.logo} onChange={(e) => set("logo")(e.target.checked)} className="size-5 accent-(--ink)" />
					Show the whole picture on black, for logos
				</label>
			)}
			<Field label="Community name" required maxLength={LIMITS.clubName} placeholder="Gaming Lounge" value={draft.name} onChange={set("name")} />
			<fieldset>
				<legend className="mb-2 text-sm font-semibold">Colour</legend>
				<div className="flex flex-wrap gap-1.5">
					{SEEDS.map((seed) => (
						<button key={seed} type="button" aria-label={`Colour ${seed}`} aria-pressed={draft.seed === seed} onClick={() => set("seed")(seed)} className="grid size-11 place-items-center border border-(--line)" style={{ background: theme(seed)["--card"] }}>
							{draft.seed === seed && <Check size={20} strokeWidth={3} aria-hidden="true" />}
						</button>
					))}
				</div>
			</fieldset>
		</FormSheet>
	);
}

export default ClubEditor;
