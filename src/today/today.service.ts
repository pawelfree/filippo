import { Inject, Injectable } from '@nestjs/common';
import { MEANING_CATALOG, type MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { StudyService } from '../study/study.service';
import { ClozeService } from '../cloze/cloze.service';

@Injectable()
export class TodayService {
  constructor(
    @Inject(StudyService) private readonly study: StudyService,
    @Inject(ClozeService) private readonly cloze: ClozeService,
    @Inject(MEANING_CATALOG) private readonly meanings: MeaningCatalogPort,
  ) {}

  async getToday() {
    const [overview, activeSession, vocabularyCount] = await Promise.all([
      this.study.overview(), this.cloze.activeSession(), this.meanings.count(),
    ]);
    return { ...overview, activeSession, vocabularyCount };
  }
}
