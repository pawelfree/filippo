import type { UnitOfWork } from '../transactions/unit-of-work';
export const REVIEW_SCHEDULER = Symbol('REVIEW_SCHEDULER');
export type ReviewRating = 1 | 2 | 3 | 4;
export interface ScheduledState { lexicalSenseId: string; dueAt: Date; version: number }
export interface ReviewSchedulerPort {
  due(now: Date, excluded: string[], unit?: UnitOfWork): Promise<ScheduledState[]>;
  futureDue(now: Date, unit?: UnitOfWork): Promise<Date | null>;
  states(ids: string[], unit?: UnitOfWork): Promise<ScheduledState[]>;
  allScheduled(unit?: UnitOfWork): Promise<string[]>;
  revision(unit?: UnitOfWork): Promise<number>;
  assertComplete(unit?: UnitOfWork): Promise<void>;
  validateState(id: string, unit?: UnitOfWork): Promise<void>;
  state(id: string, unit?: UnitOfWork): Promise<ScheduledState | null>;
  reset(unit: UnitOfWork): Promise<void>;
  prepare(): Promise<void>;
  reviewSnapshot(): Promise<Array<{ reviewEventId: string; lexicalSenseId: string }>>;
  hasNewReview(unit: UnitOfWork, senseId: string, snapshot: unknown, selectedAt: Date): Promise<boolean>;
  applyReview(unit: UnitOfWork, input: { reviewEventId: string; lexicalSenseId: string; rating: ReviewRating; reviewedAt: Date }): Promise<void>;
}
