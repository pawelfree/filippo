import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StudyService } from '../study/study.service';
import { ClozeService } from '../cloze/cloze.service';

@Injectable()
export class TodayService {
  constructor(
    @Inject(StudyService) private readonly study: StudyService,
    @Inject(ClozeService) private readonly cloze: ClozeService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async getToday() {
    const [overview, activeSession, vocabularyCount] = await Promise.all([
      this.study.overview(), this.cloze.activeSession(), this.prisma.lexicalSense.count(),
    ]);
    return { ...overview, activeSession, vocabularyCount };
  }
}
