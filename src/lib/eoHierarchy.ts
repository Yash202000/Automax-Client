import type {
  EoRecordTrackerResponse,
  EoTrackerBody,
  EoTrackerCommitment,
} from "../types/eoTracker";

export interface EoHierarchyPeople {
  byRecord: Map<string, { owner?: string; body?: EoTrackerBody }>;
  bodies: Map<string, EoTrackerBody>;
}

// The tree only has owning_body_id / assigned_user_id, but an assignment's real
// body and owner are its assigned_body / assignment_owner values (owner for a
// task). The tracker already resolves those to names, so we read them from it.
export function hierarchyPeople(
  tracker?: EoRecordTrackerResponse,
): EoHierarchyPeople {
  const byRecord: EoHierarchyPeople["byRecord"] = new Map();
  const bodies: EoHierarchyPeople["bodies"] = new Map();

  const add = (id: string, body?: EoTrackerBody | null, owner?: string) => {
    byRecord.set(id, { owner, body: body ?? undefined });
    if (body) bodies.set(body.id, body);
  };
  const addItem = (item: EoTrackerCommitment) => {
    add(item.id, item.body, item.responsible?.name);
    item.tasks?.forEach(addItem);
  };

  if (tracker) {
    add(
      tracker.record.id,
      tracker.record.body,
      tracker.record.responsible?.name,
    );
    tracker.stages?.forEach((stage) => {
      add(stage.id, stage.body);
      stage.assignments?.forEach(addItem);
    });
    tracker.assignments_without_stage?.forEach(addItem);
    tracker.direct_tasks?.forEach(addItem);
  }
  return { byRecord, bodies };
}
