export const ACTIVE_SESSION = Symbol('ACTIVE_SESSION');
export interface ActiveSessionPort {
  activeSession(): Promise<{ id: string; status: string; updatedAt: Date } | null>;
}
