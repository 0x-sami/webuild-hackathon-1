// Whether an event is over. `null` when it has no date yet. Without a time, it lasts until the end of its day.
export function hasPassed({ start }, now = new Date())
{
	const [date, time] = start.split("T");
	return date ? new Date(`${date}T${time ?? "23:59"}`) < now : null;
}
