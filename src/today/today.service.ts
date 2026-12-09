import { Inject, Injectable } from '@nestjs/common';
import { MEANING_CATALOG, type MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { STUDY_OVERVIEW, type StudyOverviewPort } from '../study/study-overview.port';
import { ACTIVE_SESSION, type ActiveSessionPort } from '../cloze/active-session.port';

@Injectable()
export class TodayService {
  constructor(
    @Inject(STUDY_OVERVIEW) private readonly study: StudyOverviewPort,
    @Inject(ACTIVE_SESSION) private readonly cloze: ActiveSessionPort,
    @Inject(MEANING_CATALOG) private readonly meanings: MeaningCatalogPort,
  ) {}

  async getToday() {
    const [overview, activeSession, vocabularyCount] = await Promise.all([
      this.study.overview(), this.cloze.activeSession(), this.meanings.count(),
    ]);
    return { ...overview, activeSession, vocabularyCount };
  }
}
