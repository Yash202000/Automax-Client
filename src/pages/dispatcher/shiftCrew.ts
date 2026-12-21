import type { Resource, ShiftAssignment } from "../../api/dispatcher";

/** True when an assignment instant falls on the calendar day the form has selected. */
export const sameLocalDay = (iso: string, day: Date): boolean => {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return false;
  return (
    when.getFullYear() === day.getFullYear() &&
    when.getMonth() === day.getMonth() &&
    when.getDate() === day.getDate()
  );
};

const clock = (value: string): [number, number] => {
  const [hour, minute] = value.slice(0, 5).split(":");
  return [Number(hour) || 0, Number(minute) || 0];
};

/** One calendar day of a shift. A shift that passes midnight ends the next morning. */
export const dutyBounds = (
  day: Date,
  startTime: string,
  endTime: string,
): { start_at: string; end_at: string } => {
  const [startHour, startMinute] = clock(startTime);
  const [endHour, endMinute] = clock(endTime);
  const start = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    startHour,
    startMinute,
    0,
    0,
  );
  const end = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    endHour,
    endMinute,
    0,
    0,
  );
  if (end <= start) end.setDate(end.getDate() + 1);
  return { start_at: start.toISOString(), end_at: end.toISOString() };
};

const isOpen = (row: ShiftAssignment) =>
  row.status === "active" || row.status === "scheduled";

/**
 * People already on this shift on this date, on any other unit.
 * A different shift, or the same shift on another date, leaves them free.
 * Every driver and partner on that unit is included, not only the first of each.
 */
export const bookedCrew = (
  resources: Resource[],
  assignments: ShiftAssignment[],
  shiftId: string,
  day: Date | undefined,
  exceptResourceId?: string,
): Set<string> => {
  const booked = new Set<string>();
  if (!shiftId || !day) return booked;
  const byId = new Map(resources.map((resource) => [resource.id, resource]));
  for (const duty of assignments) {
    if (!isOpen(duty) || duty.shift_id !== shiftId) continue;
    if (exceptResourceId && duty.resource_id === exceptResourceId) continue;
    if (!duty.start_at || !sameLocalDay(duty.start_at, day)) continue;
    const resource = byId.get(duty.resource_id);
    // Resource `driver_user_id` / `partner_user_id` may come back as either a
    // single id (legacy) or an array (current backend quirk), so flatten both
    // shapes before adding to the set.
    const asList = (v: string | string[] | null | undefined): string[] =>
      Array.isArray(v) ? v : v ? [v] : [];
    const ids: string[] = [
      ...(resource?.driver_user_ids ?? []),
      ...(resource?.partner_user_ids ?? []),
      ...asList(resource?.driver_user_id),
      ...asList(resource?.partner_user_id),
      ...asList(duty.user_id),
      ...asList(duty.partner_user_id),
    ];
    ids.forEach((userId) => booked.add(userId));
  }
  return booked;
};
