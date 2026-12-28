import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { computeParameters, convertCsvToFsrsItemsWithCardIds, FSRSBinding } from '@open-spaced-repetition/binding';
import { DefaultScheduler } from 'ts-fsrs';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class FsrsOptimizerService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async analyze() {
    const rows = await this.prisma.fsrsReview.findMany({ orderBy: [{ reviewedAt: 'asc' }, { reviewEventId: 'asc' }], select: { lexicalSenseId: true, reviewedAt: true, rating: true, revlogJson: true } });
    if (!rows.length) throw new BadRequestException('Brak historii powtórek do analizy.');
    const configRow = await this.prisma.fsrsConfigRevision.findFirst({ orderBy: { revision: 'desc' } });
    if (!configRow || configRow.modelVersion !== 'FSRS-7') throw new BadRequestException('Brak aktywnej konfiguracji FSRS-7.');
    let overrides: Record<string, unknown>;
    try { overrides = JSON.parse(configRow.overridesJson); } catch { throw new BadRequestException('Niepoprawna konfiguracja FSRS.'); }
    const csv = ['review_time,card_id,review_rating,review_duration,review_state'];
    for (const row of rows) {
      let state: unknown;
      try { state = JSON.parse(row.revlogJson).state; } catch { throw new BadRequestException('Historia zawiera niepoprawny dziennik powtórki.'); }
      if (![0, 1, 2, 3].includes(state as number) || ![1, 2, 3, 4].includes(row.rating)) throw new BadRequestException('Historia zawiera niepoprawną ocenę lub stan karty.');
      csv.push(`${row.reviewedAt.getTime()},${JSON.stringify(row.lexicalSenseId)},${row.rating},0,${state}`);
    }
    const data = convertCsvToFsrsItemsWithCardIds(new TextEncoder().encode(csv.join('\n')), 0, 'Europe/Warsaw', 'FSRS-7');
    const split = Math.floor(data.items.length * 0.8);
    const train = data.items.slice(0, split), test = data.items.slice(split);
    if (train.length < 100 || test.length < 30) throw new BadRequestException('Za mało powtórek do dopasowania i niezależnego porównania. Ucz się dalej i spróbuj ponownie.');
    const outcomes = new Set(test.map(item => item.current?.rating === 1));
    if (outcomes.size < 2) throw new BadRequestException('W części kontrolnej brakuje zarówno zapamiętanych, jak i zapomnianych odpowiedzi. Spróbuj ponownie po kolejnych powtórkach.');
    const weights = await computeParameters(train, { modelVersion: 'FSRS-7', enableShortTerm: true, cardIds: data.cardIds.slice(0, split) });
    if (weights.length !== 34 || weights.some(x => !Number.isFinite(x))) throw new BadRequestException('Optymalizator nie zwrócił poprawnych wag.');
    const current = await DefaultScheduler({ version: 'FSRS-7', ...overrides });
    const cardIds = data.cardIds.slice(split);
    const before = new FSRSBinding([...current.config.weights]).evaluate(test, cardIds).logLoss;
    const after = new FSRSBinding(weights).evaluate(test, cardIds).logLoss;
    if (!Number.isFinite(before) || !Number.isFinite(after)) throw new BadRequestException('Nie udało się wiarygodnie porównać parametrów.');
    return { revision: configRow.revision, weights, reviews: rows.length, cards: new Set(rows.map(r => r.lexicalSenseId)).size, trainCount: train.length, testCount: test.length, first: rows[0].reviewedAt, last: rows[rows.length - 1].reviewedAt, before, after };
  }
}
