export const STUDY_SELECTION = Symbol('STUDY_SELECTION');
export type StudyKind = 'due' | 'new' | 'reinforcement';
export interface StudySelectionPort {
  selectForCloze(limit: number, selection?: 'all' | 'review' | 'new', preferReady?: boolean): Promise<Array<{ lexicalSenseId: string; kind: StudyKind }>>;
}
