export const ACTIVE_ASSIGNMENT = Symbol('ACTIVE_ASSIGNMENT');
export interface ActiveAssignmentPort {
  active(): Promise<{ id: string; status: string; kind?: string; updatedAt: Date } | null>;
}
