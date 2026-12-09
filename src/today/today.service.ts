import { Inject, Injectable } from '@nestjs/common';
import { MEANING_CATALOG, type MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { STUDY_OVERVIEW, type StudyOverviewPort } from '../study/study-overview.port';
import { ACTIVE_ASSIGNMENT, type ActiveAssignmentPort } from '../cloze/active-assignment.port';

@Injectable()
export class TodayService {
  constructor(
    @Inject(STUDY_OVERVIEW) private readonly study: StudyOverviewPort,
    @Inject(ACTIVE_ASSIGNMENT) private readonly cloze: ActiveAssignmentPort,
    @Inject(MEANING_CATALOG) private readonly meanings: MeaningCatalogPort,
  ) {}

  async getToday() {
    const [overview, activeAssignment, vocabularyCount] = await Promise.all([
      this.study.overview(), this.cloze.active(), this.meanings.count(),
    ]);
    return { ...overview, activeAssignment, vocabularyCount };
  }
}
