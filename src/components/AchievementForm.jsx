import { useState } from "react";
import { removeAchievement, saveAchievement } from "../lib/clubs";
import { LIMITS } from "../lib/limits";
import Field from "./Field";
import FormSheet from "./FormSheet";
import { DANGER, TONAL } from "./Poster";

const BLANK = { title: "", date: "", details: "" };

// Adds something the admin's club achieved, or changes or deletes the one it is given.
function AchievementForm({ achievement, seed, onClose })
{
	const [draft, setDraft] = useState(achievement ?? BLANK);
	const [asking, setAsking] = useState(false);
	const [problem, setProblem] = useState(null);
	const set = (key) => (value) => setDraft((now) => ({ ...now, [key]: value }));
	const remove = () => removeAchievement(achievement.id).then(onClose, (error) => setProblem(error.message));

	return (
		<FormSheet title={achievement ? "Edit achievement" : "New achievement"} seed={seed} submit={achievement ? "Save changes" : "Add achievement"} onSubmit={() => saveAchievement(draft)} onClose={onClose}>
			<Field label="Title" required maxLength={LIMITS.achievement} placeholder="First place at a national CTF" value={draft.title} onChange={set("title")} />
			<Field label="Date" type="date" value={draft.date} onChange={set("date")} />
			<Field label="Details" area maxLength={LIMITS.achievementDetails} placeholder="What happened, and who made it happen" value={draft.details} onChange={set("details")} />
			{problem && <p role="alert" className="font-semibold text-(--error)">{problem}</p>}
			{achievement && (asking ? (
				<div className="flex flex-wrap items-center gap-2">
					<p role="alert" className="mr-auto font-semibold">Delete it for good?</p>
					<button type="button" onClick={() => setAsking(false)} className={TONAL}>Keep</button>
					<button type="button" onClick={remove} className={DANGER}>Delete</button>
				</div>
			) : <button type="button" onClick={() => setAsking(true)} className={TONAL}>Delete achievement</button>)}
		</FormSheet>
	);
}

export default AchievementForm;
