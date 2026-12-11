import type { UnitOfWork } from '../transactions/unit-of-work';
import type { FsrsConfigRevision, FsrsReview, FsrsState } from '@prisma/client';
export const REVIEW_SCHEDULER = Symbol('REVIEW_SCHEDULER');
export type ReviewRating = 1 | 2 | 3 | 4;
export interface ScheduledState { lexicalSenseId: string; dueAt: Date; version: number }
export interface ReviewSnapshot { review: FsrsReview | null; config: FsrsConfigRevision | null; state: FsrsState | null; otherState: boolean }
export interface PreparedReview {
  alreadyApplied: boolean; initializeConfig: boolean; stateId: string; expectedVersion: number | null;
  configModelVersion: string; configOverridesJson: string;
  dueAt: Date; stability: number; difficulty: number; state: string; reps: number; lapses: number;
  lastReviewAt: Date | null; schedulerData: string; configRevision: number; revlogJson: string;
}
export interface ReviewSchedulerPort {
  due(now: Date, excluded: string[], unit?: UnitOfWork): Promise<ScheduledState[]>;
  futureDue(now: Date, unit?: UnitOfWork): Promise<Date | null>;
  states(ids: string[], unit?: UnitOfWork): Promise<ScheduledState[]>;
  allScheduled(unit?: UnitOfWork): Promise<string[]>;
  revision(unit?: UnitOfWork): Promise<number>;
  assertComplete(unit?: UnitOfWork): Promise<void>;
  validateState(id: string, unit?: UnitOfWork): Promise<void>;
  validateSnapshot(state: FsrsState): void;
  state(id: string, unit?: UnitOfWork): Promise<ScheduledState | null>;
  reset(unit: UnitOfWork): Promise<void>;
  prepare(): Promise<void>;
  assertModelVersion(version: string): void;
  reviewSnapshot(): Promise<Array<{ reviewEventId: string; lexicalSenseId: string }>>;
  hasNewReview(unit: UnitOfWork, senseId: string, snapshot: unknown, selectedAt: Date): Promise<boolean>;
  applyReview(unit: UnitOfWork, input: { reviewEventId: string; lexicalSenseId: string; rating: ReviewRating; reviewedAt: Date }, options?: { meaningVerified: boolean }): Promise<void>;
  prepareReview(input: { reviewEventId: string; lexicalSenseId: string; rating: ReviewRating; reviewedAt: Date }, snapshot: ReviewSnapshot): Promise<PreparedReview>;
}
