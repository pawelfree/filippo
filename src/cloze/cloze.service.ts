import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Rating } from 'ts-fsrs';
import { PrismaService } from '../database/prisma.service';
import { ExerciseGenerationInputService } from '../exercise-generation-input/exercise-generation-input.service';
import { FsrsService } from '../fsrs/fsrs.service';
import { StudyService, dayKey } from '../study/study.service';
import { ExerciseGenerator, parseJson, validContent } from './exercise-generator';
import type { Exercise, GenerationResult } from './exercise-generator';
import { recordGrammarObservation } from '../profile/grammar-observations';

const maxCount = 20;

function hasMultipleAnswers(contentJson: string): boolean {
  const content = parseJson<{ answer_keys?: unknown }>(contentJson, {});
  return !!content.answer_keys && typeof content.answer_keys === 'object' && !Array.isArray(content.answer_keys) && Object.keys(content.answer_keys).length > 1;
}
function publicExercise(exercise: Exercise) {
  const { success_checks_by_answer_key: _checks, ...visible } = exercise;
  return visible;
}
function correctSentence(exercise: Exercise, responses: Record<string, string>): string {
  const key = Object.values(exercise.answer_keys).find((candidate) => exercise.gaps.every((gap) => responses[gap]?.trim() === candidate.fragments[gap]))
    ?? Object.values(exercise.answer_keys)[0];
  return exercise.prompt.map((part) => 'text' in part ? part.text : key.fragments[part.gap_id]).join('');
}
@Injectable()
export class ClozeService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private working = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ExerciseGenerationInputService) private readonly input: ExerciseGenerationInputService,
    @Inject(FsrsService) private readonly fsrs: FsrsService,
    @Inject(StudyService) private readonly study: StudyService,
  ) {}

  async onModuleInit(): Promise<void> {
    // A crash must not restart an already-running model attempt with a fresh budget.
    await this.prisma.clozeSession.updateMany({ where: { status: 'running' }, data: { status: 'failed' } });
    this.timer = setInterval(() => { void this.runNext(); }, 1000);
    void this.runNext();
  }
  onModuleDestroy(): void { if (this.timer) clearInterval(this.timer); }

  async createSession(countInput: unknown, modeInput: unknown = 'all') {
    if (!['all', 'review', 'new'].includes(String(modeInput))) throw new BadRequestException('Niepoprawny tryb nauki cloze.');
    const mode = modeInput as 'all' | 'review' | 'new';
    const count = mode === 'review' ? maxCount : Number(countInput);
    if (!Number.isInteger(count) || count < 1 || count > maxCount) throw new BadRequestException(`Podaj liczbę znaczeń od 1 do ${maxCount}.`);
    // Capture review identities before selection so an intervening review cannot
    // silently become the baseline of an already chosen assignment.
    const baseline = await this.prisma.fsrsReview.findMany({ select: { reviewEventId: true, lexicalSenseId: true } });
    const plan = await this.study.selectForCloze(count, mode);
    if (!plan.length) throw new BadRequestException(mode === 'review' ? 'Nie ma teraz znaczeń do powtórki.' : mode === 'new' ? 'Nie ma teraz nowych znaczeń.' : 'Na dziś nie ma znaczeń do nauki według FSRS.');
    const selected = plan.map((item) => item.lexicalSenseId);
    const kinds = Object.fromEntries(plan.map((item) => [item.lexicalSenseId, item.kind])) as Record<string, any>;
    kinds.__review_snapshot__ = Object.fromEntries(selected.map((id) => [id, baseline.filter((review) => review.lexicalSenseId === id).map((review) => review.reviewEventId)]));
    const selectionAt = new Date();
    const sessionDay = dayKey(selectionAt);
    const [existing, usage, previousAttempts, todayAttempts] = await Promise.all([
      this.prisma.clozeExercise.findMany({ where: { lexicalSenseId: { in: selected } }, orderBy: [{ batch: 'asc' }, { position: 'asc' }] }),
      this.prisma.clozeExerciseUsage.findMany({ where: { exercise: { lexicalSenseId: { in: selected } } }, select: { exerciseId: true } }),
      this.prisma.clozeAttempt.findMany({ where: { lexicalSenseId: { in: selected }, reviewedAt: { lte: selectionAt } }, select: { eventId: true, lexicalSenseId: true, exerciseId: true, reviewedAt: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
      this.prisma.studyAttempt.findMany({ where: { lexicalSenseId: { in: selected }, dayKey: sessionDay, reviewedAt: { lte: selectionAt } }, select: { eventId: true, lexicalSenseId: true, kind: true, rating: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
    ]);
    const used = new Set(usage.map((item) => item.exerciseId));
    if (existing.some((row) => hasMultipleAnswers(row.contentJson))) throw new ConflictException('Zapisane ćwiczenie ma wiele odpowiedzi i wymaga ręcznego rozstrzygnięcia przed nauką.');
    const assignments: Record<string, string> = {};
    const validRows = new Map(existing.filter((row) => validContent(parseJson<Exercise>(row.contentJson, {} as Exercise), row.lexicalSenseId, row.position)).map((row) => [row.id, row]));
    const lastAttempts = new Map<string, (typeof previousAttempts)[number]>();
    for (const attempt of previousAttempts) {
      if (!lastAttempts.has(attempt.lexicalSenseId)) lastAttempts.set(attempt.lexicalSenseId, attempt);
    }
    const lastTodayAttempt = new Map<string, (typeof todayAttempts)[number]>();
    for (const attempt of todayAttempts) {
      if (!lastTodayAttempt.has(attempt.lexicalSenseId)) lastTodayAttempt.set(attempt.lexicalSenseId, attempt);
    }
    const blockedLatest = new Set<string>();
    for (const id of selected) {
      const last = lastAttempts.get(id);
      if (!last || validRows.get(last.exerciseId)?.lexicalSenseId !== id) continue;
      const latestStudy = lastTodayAttempt.get(id);
      const failedHere = kinds[id] === 'reinforcement' && latestStudy?.eventId === last.eventId && latestStudy.rating === Rating.Again;
      if ((failedHere || kinds[id] === 'due') && dayKey(last.reviewedAt) === sessionDay) assignments[id] = last.exerciseId;
      else if (kinds[id] === 'due') blockedLatest.add(last.exerciseId);
    }
    for (const row of existing) {
      if (!assignments[row.lexicalSenseId] && !used.has(row.id) && !blockedLatest.has(row.id) && validRows.has(row.id)) assignments[row.lexicalSenseId] = row.id;
    }
    const missingCount = selected.filter((id) => !assignments[id]).length;
    const ready = missingCount === 0;
    const session = await this.prisma.clozeSession.create({ data: { selectedIdsJson: JSON.stringify(selected), selectedKindsJson: JSON.stringify(kinds), exerciseIdsJson: JSON.stringify(assignments), status: ready ? 'ready' : 'queued', generationProcessed: 0, generationTotal: missingCount, generationRequested: !ready, createdAt: selectionAt } });
    return this.session(session.id);
  }

  async resetExerciseUsage() {
    const cleared = await this.prisma.clozeExerciseUsage.deleteMany();
    return { cleared: cleared.count };
  }

  async retryMissing(id: string) {
    const session = await this.prisma.clozeSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Nie znaleziono sesji cloze.');
    if (!['ready', 'failed'].includes(session.status)) throw new ConflictException('Poczekaj na zakończenie generowania.');
    if (await this.prisma.clozeAttempt.count({ where: { sessionId: id } })) throw new ConflictException('Po rozpoczęciu nauki dokończ sesję, a następnie rozpocznij nową dla brakujących znaczeń.');
    const selected = [...new Set(parseJson<string[]>(session.selectedIdsJson, []))];
    const assignments = parseJson<Record<string, string>>(session.exerciseIdsJson, {});
    const missing = selected.filter((senseId) => !assignments[senseId]);
    if (!missing.length) throw new BadRequestException('W tej sesji nie ma brakujących ćwiczeń.');
    const changed = await this.prisma.clozeSession.updateMany({ where: { id, status: session.status }, data: { status: 'queued', failuresJson: '{}', generationProcessed: 0, generationTotal: missing.length, generationRequested: true } });
    if (!changed.count) throw new ConflictException('Stan generowania zmienił się. Odśwież stronę.');
    return this.session(id);
  }

  async listSessions() {
    const rows = await this.prisma.clozeSession.findMany({ where: { generationRequested: true }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, createdAt: true } });
    const summaries = await Promise.all(rows.map(async (row) => {
      try {
        const { current: _current, finished: _finished, ...summary } = await this.session(row.id);
        return { ...summary, createdAt: row.createdAt };
      } catch (error) {
        if (error instanceof NotFoundException) return null;
        throw error;
      }
    }));
    return summaries.filter((summary) => summary !== null);
  }

  async activeSession() {
    const rows = await this.prisma.clozeSession.findMany({ orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], select: { id: true, updatedAt: true, status: true, selectedIdsJson: true, exerciseIdsJson: true, cursor: true } });
    for (const row of rows) {
      let ids: unknown; let assignments: unknown;
      try { ids = JSON.parse(row.selectedIdsJson); assignments = JSON.parse(row.exerciseIdsJson); } catch { throw new ConflictException('Zapisana sesja ma nieczytelne dane.'); }
      if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string') || !assignments || typeof assignments !== 'object' || Array.isArray(assignments) || row.cursor < 0 || row.cursor > ids.length || !['queued', 'running', 'ready', 'failed'].includes(row.status)) throw new ConflictException('Zapisana sesja ma niepoprawne dane.');
      const state = await this.session(row.id);
      if (state.status !== 'ready' || !state.finished || state.missingCount > 0) return { id: row.id, status: state.status, updatedAt: row.updatedAt };
    }
    return null;
  }

  async session(id: string) {
    const session = await this.prisma.clozeSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Nie znaleziono sesji cloze.');
    const selected = parseJson<string[]>(session.selectedIdsJson, []);
    const distinct = [...new Set(selected)];
    const kinds = parseJson<Record<string, string>>(session.selectedKindsJson, {});
    const assignments = parseJson<Record<string, string>>(session.exerciseIdsJson, {});
    const failures = parseJson<Record<string, string>>(session.failuresJson, {});
    const failureIds = [...new Set(Object.keys(failures).map((key) => key.split(':')[0]))];
    const [attempts, failedSenses] = await Promise.all([
      this.prisma.clozeAttempt.findMany({ where: { sessionId: id }, select: { lexicalSenseId: true } }),
      failureIds.length ? this.prisma.lexicalSense.findMany({ where: { id: { in: failureIds } }, select: { id: true, lexicalItem: true, definition: true, detailsJson: true } }) : Promise.resolve([]),
    ]);
    const failureLabels = Object.fromEntries(failedSenses.map((sense) => {
      const details = parseJson<Record<string, unknown>>(sense.detailsJson || '', {});
      const glosses = details.glosses_pl;
      const gloss = Array.isArray(glosses) && typeof glosses[0] === 'string' ? glosses[0] : typeof details.definition_pl === 'string' ? details.definition_pl : sense.definition;
      return [sense.id, `${sense.lexicalItem} — ${gloss}`];
    }));
    const completedCount = new Set(attempts.map((item) => item.lexicalSenseId)).size;
    const missingCount = distinct.filter((senseId) => !assignments[senseId]).length;
    const common = { id: session.id, status: session.status, requestedCount: distinct.length, completedCount, missingCount, generation: { processed: session.generationProcessed, total: session.generationTotal }, failures, failureLabels };
    if (session.status !== 'ready') return { ...common, current: null, finished: session.status === 'failed' };
    const rows = await this.prisma.clozeExercise.findMany({ where: { lexicalSenseId: { in: distinct } }, orderBy: [{ batch: 'asc' }, { position: 'asc' }] });
    if (rows.some((row) => hasMultipleAnswers(row.contentJson))) throw new ConflictException('Zapisane ćwiczenie ma wiele odpowiedzi i wymaga ręcznego rozstrzygnięcia przed nauką.');
    const byId = new Map(rows.filter((row) => validContent(parseJson<Exercise>(row.contentJson, {} as Exercise), row.lexicalSenseId, row.position)).map((row) => [row.id, row]));
    const legacy = !Object.keys(kinds).length;
    const legacyRows = new Map(rows.filter((row) => row.batch === 1 && row.position === 1 && byId.has(row.id)).map((row) => [row.lexicalSenseId, row]));
    const assigned = (senseId: string) => byId.get(assignments[senseId]) ?? (legacy ? legacyRows.get(senseId) : undefined);
    let index = session.cursor;
    while (index < selected.length && !assigned(selected[index])) index += 1;
    if (index === selected.length) return { ...common, current: null, finished: true };
    const row = assigned(selected[index])!;
    const exercise = parseJson<Exercise>(row.contentJson, {} as Exercise);
    const kind = attempts.some((item) => item.lexicalSenseId === selected[index]) ? 'reinforcement' : kinds[selected[index]] ?? 'new';
    return { ...common, current: { position: index, kind, exerciseId: row.id, exercise: publicExercise(exercise) }, finished: false };
  }

  async answer(id: string, body: { eventId?: unknown; position?: unknown; responses?: unknown; rating?: unknown; mistakeCount?: unknown }) {
    const eventId = body?.eventId;
    const position = body?.position;
    const responses = body?.responses;
    if (typeof eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)
      || !Number.isInteger(position) || typeof responses !== 'object' || responses === null || Array.isArray(responses)
      || (body.rating !== undefined && ![1, 2, 3, 4].includes(body.rating as number))
      || (body.mistakeCount !== undefined && (!Number.isSafeInteger(body.mistakeCount) || (body.mistakeCount as number) < 0))
      || Object.values(responses).some((value) => typeof value !== 'string' || value.length > 200)) throw new BadRequestException('Niepoprawna odpowiedź cloze.');
    const values = responses as Record<string, string>;
    await this.fsrs.getConfig();
    let result: { correct: boolean; rating: number; kind: string; sentence: string; exercise: ReturnType<typeof publicExercise> } | undefined;
    for (let retry = 0; retry < 3; retry += 1) {
      try {
        result = await this.prisma.$transaction(async (tx) => {
          const prior = await tx.clozeAttempt.findUnique({ where: { eventId } });
          if (prior) {
            if (prior.sessionId !== id || prior.position !== position || prior.responseJson !== JSON.stringify(values) || (body.rating !== undefined && prior.rating !== body.rating)) throw new ConflictException('Identyfikator odpowiedzi został już użyty.');
            const observations = await tx.$queryRaw<Array<{ mistakeCount: number }>>`SELECT "mistakeCount" FROM "GrammarObservation" WHERE "eventId" = ${eventId}`;
            if (observations.length && observations[0].mistakeCount !== body.mistakeCount) throw new ConflictException('Identyfikator odpowiedzi został użyty z inną liczbą pomyłek.');
            const priorExercise = await tx.clozeExercise.findUnique({ where: { id: prior.exerciseId } });
            if (!priorExercise) throw new ConflictException('Nie znaleziono ocenionego ćwiczenia.');
            const exercise = parseJson<Exercise>(priorExercise.contentJson, {} as Exercise);
            if (!validContent(exercise, prior.lexicalSenseId, priorExercise.position)) throw new ConflictException('Ocenione ćwiczenie jest niepoprawne.');
            const studyAttempt = await tx.studyAttempt.findUnique({ where: { eventId }, select: { kind: true } });
            return { correct: prior.correct, rating: prior.rating, kind: studyAttempt?.kind ?? 'new', sentence: correctSentence(exercise, values), exercise: publicExercise(exercise) };
          }
          const session = await tx.clozeSession.findUnique({ where: { id } });
          if (!session || session.status !== 'ready') throw new ConflictException('Sesja nie jest gotowa.');
          const ids = parseJson<string[]>(session.selectedIdsJson, []);
          const kinds = parseJson<Record<string, string>>(session.selectedKindsJson, {});
          const assignments = parseJson<Record<string, string>>(session.exerciseIdsJson, {});
          const rows = await tx.clozeExercise.findMany({ where: { lexicalSenseId: { in: ids } }, orderBy: [{ batch: 'asc' }, { position: 'asc' }] });
          const legacy = !Object.keys(kinds).length;
          const byId = new Map(rows.map((row) => [row.id, row]));
          const assigned = (senseId: string) => byId.get(assignments[senseId]) ?? (legacy ? rows.find((row) => row.lexicalSenseId === senseId && row.batch === 1 && row.position === 1) : undefined);
          let current = session.cursor;
          while (current < ids.length && !assigned(ids[current])) current += 1;
          if (current !== position || current >= ids.length) throw new ConflictException('Ta pozycja sesji nie jest już aktualna.');
          const row = assigned(ids[current])!;
          const exercise = parseJson<Exercise>(row.contentJson, {} as Exercise);
          if (!validContent(exercise, ids[current], row.position) || Object.keys(values).length !== exercise.gaps.length || exercise.gaps.some((gap) => !(gap in values))) throw new BadRequestException('Odpowiedź nie pasuje do luk ćwiczenia.');
          const correct = Object.values(exercise.answer_keys).some((key) => exercise.gaps.every((gap) => values[gap].trim() === key.fragments[gap]));
          const rating = body.rating === undefined ? (correct ? Rating.Easy : Rating.Again) : body.rating as 1 | 2 | 3 | 4;
          const reviewedAt = new Date();
          const previous = await tx.clozeAttempt.findFirst({ where: { sessionId: id, lexicalSenseId: ids[current] }, select: { eventId: true } });
          const kind = previous ? 'reinforcement' : kinds[ids[current]] ?? 'new';
          const formal = kind !== 'reinforcement';
          if (formal) {
            const snapshot = (kinds as Record<string, any>).__review_snapshot__?.[ids[current]];
            let later: unknown;
            if (Array.isArray(snapshot) && snapshot.every((item) => typeof item === 'string')) {
              const known = new Set(snapshot);
              const reviews = await tx.fsrsReview.findMany({ where: { lexicalSenseId: ids[current] }, select: { reviewEventId: true } });
              later = reviews.some((review) => !known.has(review.reviewEventId));
            } else {
              later = await tx.fsrsReview.findFirst({ where: { lexicalSenseId: ids[current], createdAt: { gte: session.createdAt } }, select: { reviewEventId: true } });
            }
            if (later) throw new ConflictException('Przydział tej sesji jest nieaktualny: to znaczenie zostało już ocenione. Wróć do Dzisiaj i rozpocznij aktualną kolejkę.');
          }
          const reviewId = formal ? `cloze:${eventId}` : null;
          if (reviewId) await this.fsrs.applyReviewInTransaction(tx, { reviewEventId: reviewId, lexicalSenseId: ids[current], rating, reviewedAt });
          if (formal && body.mistakeCount !== undefined) await recordGrammarObservation(tx, { eventId, taxonomyNodeId: exercise.primary_grammar_target.taxonomy_node_id, correct, mistakeCount: body.mistakeCount as number, observedAt: reviewedAt });
          await tx.studyAttempt.create({ data: { eventId, lexicalSenseId: ids[current], presentationToken: `cloze:${id}:${current}`, kind, rating, reviewedAt, dayKey: dayKey(reviewedAt), fsrsReviewEventId: reviewId } });
          await tx.clozeAttempt.create({ data: { eventId, sessionId: id, lexicalSenseId: ids[current], exerciseId: row.id, position: current, responseJson: JSON.stringify(values), correct, rating, reviewedAt } });
          await tx.clozeExerciseUsage.upsert({ where: { exerciseId: row.id }, create: { exerciseId: row.id, usedAt: reviewedAt }, update: {} });
          if (rating === Rating.Again) {
            if (kind === 'due') {
              let insert = current + 1;
              while (insert < ids.length && kinds[ids[insert]] !== 'new') insert += 1;
              ids.splice(insert, 0, ids[current]);
            } else ids.push(ids[current]);
          }
          const changed = await tx.clozeSession.updateMany({ where: { id, cursor: session.cursor }, data: { cursor: current + 1, selectedIdsJson: JSON.stringify(ids) } });
          if (!changed.count) throw new ConflictException('Sesja zmieniła się podczas zapisu.');
          return { correct, rating, kind, sentence: correctSentence(exercise, values), exercise: publicExercise(exercise) };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code) && retry < 2) continue;
        throw error;
      }
    }
    if (!result) throw new ConflictException('Nie udało się zapisać odpowiedzi.');
    return { accepted: result, ...(await this.session(id)) };
  }

  private async runNext(): Promise<void> {
    if (this.working) return;
    this.working = true;
    let runningId: string | null = null;
    try {
      const queued = await this.prisma.clozeSession.findFirst({ where: { status: 'queued' }, orderBy: { createdAt: 'asc' } });
      if (!queued) return;
      const claimed = await this.prisma.clozeSession.updateMany({ where: { id: queued.id, status: 'queued' }, data: { status: 'running' } });
      if (!claimed.count) return;
      runningId = queued.id;
      const ids = [...new Set(parseJson<string[]>(queued.selectedIdsJson, []))];
      const assignments = parseJson<Record<string, string>>(queued.exerciseIdsJson, {});
      const kinds = parseJson<Record<string, string>>(queued.selectedKindsJson, {});
      const failures: Record<string, string> = {};
      const missing: Array<{ id: string; batch: number }> = [];
      for (const id of ids) {
        if (assignments[id]) continue;
        const present = await this.prisma.clozeExercise.findMany({ where: { lexicalSenseId: id }, orderBy: [{ batch: 'asc' }, { position: 'asc' }] });
        const used = await this.prisma.clozeExerciseUsage.findMany({ where: { exercise: { lexicalSenseId: id } }, select: { exerciseId: true } });
        const usedIds = new Set(used.map((item) => item.exerciseId));
        const last = kinds[id] === 'due' ? await this.prisma.clozeAttempt.findFirst({ where: { lexicalSenseId: id, reviewedAt: { lte: queued.createdAt } }, select: { exerciseId: true, reviewedAt: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }) : null;
        const blockedLatest = last && dayKey(last.reviewedAt) !== dayKey(queued.createdAt) ? last.exerciseId : null;
        const available = present.find((row) => !usedIds.has(row.id) && row.id !== blockedLatest && validContent(parseJson<Exercise>(row.contentJson, {} as Exercise), id, row.position));
        if (available) assignments[id] = available.id;
        else missing.push({ id, batch: Math.max(0, ...present.map((row) => row.batch)) + 1 });
      }
      const prepared = await this.prisma.clozeSession.updateMany({ where: { id: queued.id, status: 'running' }, data: { exerciseIdsJson: JSON.stringify(assignments), generationTotal: missing.length, generationProcessed: 0 } });
      if (!prepared.count) return;
      for (let offset = 0; offset < missing.length; offset += 5) {
        const group = missing.slice(offset, offset + 5);
        let generated: GenerationResult | undefined;
        try {
          generated = await this.generate(group.map((item) => item.id));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Nie udało się wygenerować ćwiczeń.';
          for (const { id, batch } of group) for (const position of [1, 2, 3, 4]) failures[`${id}:${batch}:${position}`] = message;
        }
        const active = await this.prisma.$transaction(async (tx) => {
          if (!await tx.clozeSession.findFirst({ where: { id: queued.id, status: 'running' }, select: { id: true } })) return false;
          const results = new Map(generated?.results.map((result) => [result.lexical_sense_id, result]) ?? []);
          for (const { id, batch } of group) {
            for (const slot of results.get(id)?.slots ?? []) {
              if (slot.exercise) {
                const row = await tx.clozeExercise.create({ data: { lexicalSenseId: id, batch, position: slot.position, contentJson: JSON.stringify(slot.exercise) } });
                if (!assignments[id]) assignments[id] = row.id;
              } else failures[`${id}:${batch}:${slot.position}`] = slot.failure?.reason || 'Nie udało się wygenerować ćwiczenia.';
            }
          }
          await tx.clozeSession.updateMany({ where: { id: queued.id, status: 'running' }, data: { failuresJson: JSON.stringify(failures), exerciseIdsJson: JSON.stringify(assignments), generationProcessed: { increment: group.length } } });
          return true;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        if (!active) return;
      }
      await this.prisma.clozeSession.updateMany({ where: { id: queued.id, status: 'running' }, data: { status: 'ready', failuresJson: JSON.stringify(failures), generationRequested: missing.length > 0 } });
    } catch (error) {
      console.error('[Cloze generation worker]', error);
      if (runningId) {
        try { await this.prisma.clozeSession.updateMany({ where: { id: runningId, status: 'running' }, data: { status: 'failed' } }); }
        catch (saveError) { console.error('[Cloze generation failure state]', saveError); }
      }
    }
    finally { this.working = false; }
  }

  private async generate(ids: string[]): Promise<GenerationResult> {
    return new ExerciseGenerator(this.prisma, this.input).generate(ids);
  }
}
