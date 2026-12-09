export const ReviewGrade = { Again: 1, Hard: 2, Good: 3, Easy: 4 } as const;
export type ReviewGrade = typeof ReviewGrade[keyof typeof ReviewGrade];
