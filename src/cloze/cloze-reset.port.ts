import type { UnitOfWork } from '../transactions/unit-of-work';
export const CLOZE_RESET = Symbol('CLOZE_RESET');
export interface ClozeResetPort { clear(unit: UnitOfWork): Promise<void> }
