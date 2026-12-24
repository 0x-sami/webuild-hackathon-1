import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { submitIdea } from "../lib/clubs";
import { LIMITS } from "../lib/limits";
import { photoUrl, preparePhoto } from "../lib/photos";
import { DEFAULT_SEED } from "../lib/theme";
import Field from "./Field";
import FormSheet from "./FormSheet";

const BLANK = { name: "", purpose: "", need: "", audience: "", logo: null, banner: null };

// Picks one picture and shows it the way it will look. `shape` gives the size.
function PicturePicker({ label, shape, photo, onPick, onProblem, ...options })
{
	const pick = async (file) =>
	{
		if (!file) return;
		onProblem(null);
		try { onPick(await preparePhoto(file, options)); }
		catch (error) { onProblem(error.message); }
	};

	return (
		<div className={shape}>
			<p className="mb-1.5 px-1 text-sm font-semibold">{label}<span className="font-normal text-(--soft-ink)"> (optional)</span></p>
			<div className="relative">
				<label className="press grid h-32 cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-(--outline) text-sm font-semibold focus-within:ring-2 focus-within:ring-(--accent)">
					{photo ? <img src={photoUrl(photo)} alt="" className="absolute inset-0 size-full rounded-md object-cover" /> : <span className="grid justify-items-center gap-1.5"><ImagePlus size={22} aria-hidden="true" /> Add</span>}
					<input type="file" accept="image/*" aria-label={label} className="sr-only" onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} />
				</label>
				{photo && <button type="button" onClick={() => onPick(null)} aria-label={`Remove ${label.toLowerCase()}`} className="press absolute top-1 right-1 grid size-9 place-items-center rounded-md bg-(--surface)"><X size={18} aria-hidden="true" /></button>}
			</div>
		</div>
	);
}

// A student's idea for a club that does not exist yet.
function IdeaForm({ onSent, onClose })
{
	const [idea, setIdea] = useState(BLANK);
	const [problem, setProblem] = useState(null);
	const set = (key) => (value) => setIdea((now) => ({ ...now, [key]: value }));
	const send = async () =>
	{
		await submitIdea(idea);
		onSent(idea.name.trim());
	};

	return (
		<FormSheet title="Submit club idea" seed={DEFAULT_SEED} submit="Submit idea" onSubmit={send} onClose={onClose}>
			<Field label="Club name" required maxLength={LIMITS.clubName} value={idea.name} onChange={set("name")} />
			<Field label="What is the club for?" required area maxLength={LIMITS.idea} value={idea.purpose} onChange={set("purpose")} />
			<Field label="Why is the club needed?" required area maxLength={LIMITS.idea} value={idea.need} onChange={set("need")} />
			<Field label="Who can join the club?" required area maxLength={LIMITS.idea} value={idea.audience} onChange={set("audience")} />
			<fieldset className="border-t border-(--line) pt-4">
				<legend className="sr-only">Club presentation</legend>
				<p className="display mb-3 text-2xl" aria-hidden="true">Club presentation</p>
				<div className="flex gap-3">
					<PicturePicker label="Logo" shape="w-32 shrink-0" square max={512} photo={idea.logo} onPick={set("logo")} onProblem={setProblem} />
					<PicturePicker label="Banner" shape="min-w-0 flex-1" photo={idea.banner} onPick={set("banner")} onProblem={setProblem} />
				</div>
				{problem && <p role="alert" className="mt-3 font-semibold text-(--error)">{problem}</p>}
			</fieldset>
			<p className="text-sm text-(--soft-ink)">The Sparklers check your idea first. Once they approve it, everyone on Spark can see it with your username, vote on it and comment.</p>
		</FormSheet>
	);
}

export default IdeaForm;
