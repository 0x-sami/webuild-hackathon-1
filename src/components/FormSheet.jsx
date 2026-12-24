import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { theme } from "../lib/theme";
import { FILLED } from "./Poster";

// A small form that slides up. `onSubmit` may throw, and then the form stays open and says why.
function FormSheet({ title, seed, submit, onSubmit, onClose, children })
{
	const dialog = useRef(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);

	useEffect(() =>
	{
		const element = dialog.current;
		element.showModal();
		return () => element.close();
	}, []);

	const send = async (e) =>
	{
		e.preventDefault();
		setBusy(true);
		setError(null);
		try
		{
			await onSubmit();
			onClose();
		}
		catch (problem)
		{
			setError(problem.message);
			setBusy(false);
		}
	};

	return (
		<dialog ref={dialog} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} style={theme(seed)} className="sheet fixed inset-x-0 top-auto bottom-0 m-0 max-h-[94dvh] w-full max-w-none overflow-y-auto border border-(--line) bg-(--surface) p-0 text-(--ink) sm:inset-0 sm:m-auto sm:h-fit sm:w-136 sm:rounded-2xl">
			<form onSubmit={send}>
				<header className="flex items-center justify-between gap-3 border-b border-(--line) py-2 pr-2 pl-5">
					<h2 className="display text-2xl">{title}</h2>
					<button type="button" onClick={onClose} aria-label="Close" className="press grid size-12 shrink-0 place-items-center hover:bg-(--tonal)"><X size={22} /></button>
				</header>
				<div className="grid gap-4 p-5">{children}</div>
				<footer className="p-5 pt-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
					{error && <p role="alert" className="mb-3 font-semibold text-[#B3261E]">{error}</p>}
					<button type="submit" disabled={busy} className={`${FILLED} w-full`}>{busy ? "One moment" : submit}</button>
				</footer>
			</form>
		</dialog>
	);
}

export default FormSheet;
