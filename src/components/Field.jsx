import { useId } from "react";

export const INPUT = "w-full border border-(--outline) bg-(--surface) px-4 py-3.5 text-base outline-none transition-shadow placeholder:text-(--soft-ink)/80 focus:ring-2 focus:ring-(--accent)";
const LOCKED = "cursor-default border-(--line)! bg-(--ink)/5! text-(--soft-ink)";

export function Count({ value, max, className = "" })
{
	return <span className={`text-sm tabular-nums ${value.length >= max ? "font-semibold text-(--error)" : "text-(--soft-ink)"} ${className}`}>{value.length}/{max}</span>;
}

function Field({ label, area = false, className = "", onChange, ...props })
{
	const id = useId();
	const Input = area ? "textarea" : "input";
	return (
		<div className={className}>
			<div className="mb-1.5 flex items-baseline justify-between gap-3 px-1 text-sm">
				<label htmlFor={id} className="font-semibold">{label}{!props.required && <span className="font-normal text-(--soft-ink)"> (optional)</span>}</label>
				{props.maxLength && <Count value={props.value} max={props.maxLength} />}
			</div>
			<Input id={id} rows={area ? 3 : undefined} className={`${INPUT} ${area ? "block resize-none" : ""} ${props.readOnly ? LOCKED : ""}`} onChange={(e) => onChange(e.target.value)} {...props} />
		</div>
	);
}

export default Field;
