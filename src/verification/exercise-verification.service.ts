import { BadGatewayException, BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '@prisma/client';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import type { Exercise } from '../exercise-generation/exercise.types';
import { parseJson } from '../shared/json';
import { openAiModel } from '../shared/openai-model';
import { decodeStructuredResult, structuredExerciseSchema } from '../exercise-generation/structured-output';
import { splitMultiwordGaps } from '../exercise-generation/split-multiword-gaps';
import { BackgroundResponsePending, BackgroundResponseRetryable, BackgroundResponseUnavailable } from '../exercise-generation/exercise-generator.port';
import { retryAfterMs } from '../background-tasks/retry-after';
import { verificationCheckpoint } from './verification-checkpoint';
import { exerciseFingerprint as fingerprint } from '../exercise-catalog/verification-eligibility';

const textOf = (content: Exercise) => {
  if (!content || !Array.isArray(content.prompt) || !content.answer_keys || typeof content.answer_keys !== 'object') return [];
  return Object.values(content.answer_keys).flatMap((answer) => {
    if (!answer?.fragments || typeof answer.fragments !== 'object') return [];
    return [content.prompt.map((part) => !part || typeof part !== 'object' ? '' : 'text' in part ? part.text : answer.fragments[part.gap_id] || '').join('')];
  });
};
const selectRecord = { id: true, position: true, contentJson: true, lexicalSenseId: true, lexicalSense: { select: { lexicalItem: true, definition: true } }, verification: true } as const;

@Injectable()
export class ExerciseVerificationService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}

  private async fence(tx: Prisma.TransactionClient, guard?: { id: string; token: string }) {
    if (!guard) return;
    const owned = await tx.verificationJob.updateMany({ where: { id: guard.id, status: { in: ['running', 'stopping'] }, leaseToken: guard.token, leaseUntil: { gt: new Date() } }, data: { leaseUntil: new Date(Date.now() + 540_000) } });
    if (!owned.count) throw new ConflictException('Zadanie weryfikacji zostało przerwane.');
  }

  private async checkpoint(tx: Prisma.TransactionClient, guard: { id: string; token: string }, update: (state: any) => void) {
    await this.fence(tx, guard);
    const job = await tx.verificationJob.findUniqueOrThrow({ where: { id: guard.id } });
    const state = verificationCheckpoint(job.checkpointJson);
    update(state);
    await tx.verificationJob.update({ where: { id: guard.id }, data: { checkpointJson: JSON.stringify(state) } });
  }

  private async completeWork(tx: Prisma.TransactionClient, guard?: { id: string; token: string }) {
    if (guard) await this.checkpoint(tx, guard, state => { state.done = true; });
  }

  private async response(body: any, guard: { id: string; token: string } | undefined, step: string): Promise<any> {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new BadGatewayException('Brak konfiguracji OPENAI_API_KEY na serwerze.');
    const url = process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses';
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    if (!guard) {
      let res: Response;
      try { res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) }); }
      catch { throw new BadGatewayException('Nie udało się połączyć z OpenAI.'); }
      if (!res.ok) throw new BadGatewayException(`OpenAI zwróciło błąd HTTP ${res.status}.`);
      return res.json();
    }
    const digest = createHash('sha256').update(JSON.stringify(body)).digest('hex');
    let entry: any;
    let fresh = false;
    await this.db.$transaction(async tx => {
      await this.checkpoint(tx, guard, state => {
        state.requests ||= {};
        entry = state.requests[step];
        if (entry && entry.digest !== digest) throw new ConflictException('Dane ćwiczenia zmieniły się podczas weryfikacji.');
        if (!entry) { fresh = true; entry = state.requests[step] = { digest, status: 'starting', startedAt: Date.now() }; }
      });
    });
    if (entry.status === 'done') return entry.raw;
    if (entry.startedAt && Date.now() - entry.startedAt > 30 * 60_000) throw new BackgroundResponseUnavailable('Przekroczono czas oczekiwania na odpowiedź OpenAI.');
    if (!fresh && !entry.id) throw new BackgroundResponseUnavailable('Przerwano przed zapisaniem identyfikatora odpowiedzi OpenAI.');
    let res: Response;
    try {
      res = await fetch(fresh ? url : `${url}/${encodeURIComponent(entry.id)}`, fresh
        ? { method: 'POST', headers, body: JSON.stringify({ ...body, background: true }), signal: AbortSignal.timeout(60_000) }
        : { headers, signal: AbortSignal.timeout(30_000) });
    } catch { if (!fresh) throw new BackgroundResponseRetryable('Nie udało się odczytać wyniku OpenAI.'); throw new BackgroundResponseUnavailable('Nieznany wynik rozpoczęcia zadania OpenAI.'); }
    if (!res.ok) {
      let errorCode: string | undefined;
      try { errorCode = ((await res.json()) as any)?.error?.code; } catch {}
      if (!fresh && (res.status >= 500 || (res.status === 429 && (!errorCode || errorCode === 'rate_limit_exceeded')))) throw new BackgroundResponseRetryable('OpenAI chwilowo nie udostępnia wyniku.', retryAfterMs(res.headers.get('retry-after')));
      throw new BackgroundResponseUnavailable(`OpenAI zwróciło błąd HTTP ${res.status}.`);
    }
    let raw: any;
    try { raw = await res.json(); } catch { throw new BackgroundResponseUnavailable('Nieczytelna odpowiedź OpenAI.'); }
    if (fresh && !raw.id) throw new BackgroundResponseUnavailable('OpenAI nie podało identyfikatora odpowiedzi.');
    if (raw.status !== 'queued' && raw.status !== 'in_progress' && raw.status !== 'completed') throw new BackgroundResponseUnavailable('OpenAI nie zakończyło zadania poprawnie.');
    await this.db.$transaction(async tx => {
      await this.checkpoint(tx, guard, state => {
        const current = state.requests?.[step];
        if (!current || current.digest !== digest) throw new ConflictException('Zadanie zmieniło się.');
        current.id = raw.id || entry.id;
        current.status = raw.status === 'completed' ? 'done' : 'pending';
        if (current.status === 'done') current.raw = raw;
      });
    });
    if (raw.status !== 'completed') throw new BackgroundResponsePending();
    return raw;
  }

  async coverage() {
    const senses = await this.db.lexicalSense.findMany({
      select: { id: true, lexicalItem: true, definition: true, language: true,
        clozeExercises: { select: { id: true, position: true, contentJson: true } } },
      orderBy: [{ lexicalItem: 'asc' }, { definition: 'asc' }, { id: 'asc' }],
    });
    const items = new Set(senses.map((sense) => `${sense.language}\0${sense.lexicalItem.trim().toLocaleLowerCase('it')}`));
    const missing = senses.filter((sense) => !sense.clozeExercises.some((exercise) =>
      this.validator.valid(parseJson<Exercise>(exercise.contentJson, {} as Exercise), sense.id, exercise.position)))
      .map((sense) => ({ id: sense.id, lexicalItem: sense.lexicalItem, definition: sense.definition, language: sense.language,
        reason: sense.clozeExercises.length ? 'no_valid_exercises' : 'no_exercises' }));
    const missingItems = new Set(missing.map((sense) => `${sense.language}\0${sense.lexicalItem.trim().toLocaleLowerCase('it')}`));
    return { checkedItems: items.size, checkedMeanings: senses.length, missingItems: missingItems.size, missingMeanings: missing.length, missing };
  }

  async qualityInventory() {
    const records = await this.db.clozeExercise.findMany({
      select: selectRecord,
      orderBy: [{ lexicalSenseId: 'asc' }, { batch: 'asc' }, { position: 'asc' }],
    });
    const invalid: any[] = [];
    const findings: any[] = [];
    const repaired: any[] = [];
    const ids: string[] = [];
    let accepted = 0;
    for (const record of records) {
      const content = parseJson<Exercise>(record.contentJson, {} as Exercise);
      const current = record.verification?.contentHash === fingerprint(record) ? record.verification : null;
      const valid = this.validator.valid(content, record.lexicalSenseId, record.position);
      const details = { id: record.id, hash: fingerprint(record), ...record.lexicalSense, sentences_it: textOf(content), sentence_pl: typeof content?.sentence_pl === 'string' ? content.sentence_pl : '', status: current?.status || 'problem', explanation: current?.explanation || 'Nie przeszło kontroli struktury, luk lub celu gramatycznego.', attempts: current?.repairAttempts || 0, previous: current?.previousContentJson || null, structurallyValid: valid };
      if (!valid) invalid.push(details);
      else if (current && ['ok', 'manual'].includes(current.status)) { accepted++; if (current.previousContentJson) repaired.push(details); }
      else if (current) findings.push(details);
      else ids.push(record.id);
    }
    return { total: records.length, invalid, findings, repaired, accepted, ids };
  }

  async clearRepaired(items: unknown) {
    if (!Array.isArray(items) || !items.length || items.length > 10000 || items.some((item) => !item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id || typeof item.hash !== 'string' || !item.hash || typeof item.previous !== 'string' || !item.previous)) throw new BadRequestException('Niepoprawna lista poprawionych ćwiczeń.');
    const result = await this.db.exerciseVerification.updateMany({
      where: { status: { in: ['ok', 'manual'] }, OR: items.map((item) => ({ exerciseId: item.id, contentHash: item.hash, previousContentJson: item.previous })) },
      data: { previousContentJson: null },
    });
    return { cleared: result.count };
  }

  async qualityBatch(ids: unknown, guard?: { id: string; token: string }) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 10 || ids.some((id) => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) throw new BadRequestException('Podaj od 1 do 10 różnych identyfikatorów ćwiczeń.');
    const records = await this.db.clozeExercise.findMany({ where: { id: { in: ids } },
      select: selectRecord });
    if (records.length !== ids.length) throw new BadRequestException('Lista ćwiczeń zmieniła się. Uruchom weryfikację ponownie.');
    records.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    const exercises = records.map((record) => {
      const content = parseJson<Exercise>(record.contentJson, {} as Exercise);
      if (!this.validator.valid(content, record.lexicalSenseId, record.position)) throw new BadRequestException('Ćwiczenie zmieniło się w trakcie weryfikacji. Uruchom ją ponownie.');
      if (record.verification?.contentHash === fingerprint(record)) throw new ConflictException('Wynik tego ćwiczenia już zapisano. Odśwież weryfikację.');
      return { id: record.id, lexicalItem: record.lexicalSense.lexicalItem, definition: record.lexicalSense.definition, sentences_it: textOf(content), sentence_pl: content.sentence_pl };
    });
    const results = await this.review(exercises, guard, 'review');
    await this.db.$transaction(async (tx) => {
      await this.fence(tx, guard);
      for (const record of records) {
        const fresh = await tx.clozeExercise.findUnique({ where: { id: record.id }, select: selectRecord });
        if (!fresh || fingerprint(fresh) !== fingerprint(record) || fresh.verification?.updatedAt.getTime() !== record.verification?.updatedAt.getTime()) throw new ConflictException('Ćwiczenie lub wynik zmieniły się podczas weryfikacji.');
        const result = results.find((entry: any) => entry.id === record.id)!;
        await tx.exerciseVerification.upsert({ where: { exerciseId: record.id }, create: { exerciseId: record.id, contentHash: fingerprint(record), status: result.verdict, explanation: result.explanation }, update: { contentHash: fingerprint(record), status: result.verdict, explanation: result.explanation, repairAttempts: 0, previousContentJson: null } });
      }
      await this.completeWork(tx, guard);
    }, { isolationLevel: 'Serializable' });
    return results;
  }

  private async review(exercises: Array<{ id: string; lexicalItem: string; definition: string; sentences_it: string[]; sentence_pl: string }>, guard?: { id: string; token: string }, step = 'review') {
    const ids = exercises.map((exercise) => exercise.id);
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new BadGatewayException('Brak konfiguracji OPENAI_API_KEY na serwerze.');
    const model = openAiModel(true);
    const instructions = 'Oceń każde ćwiczenie włoskiego: poprawność gramatyczną i naturalność włoskiego zdania, zgodność z podanym znaczeniem oraz wierność polskiego tłumaczenia. Oceń wszystkie warianty zdania. Nie wymyślaj błędów; jeśli nie masz pewności, wybierz uncertain. Dla problem i uncertain wyjaśnij krótko po polsku, co wymaga sprawdzenia. Dla ok zwróć pusty opis. Zachowaj dokładnie wszystkie identyfikatory, każdy raz.';
    const schemaFor = (legacy: boolean) => ({ type: 'object', additionalProperties: false, required: ['results'], properties: { results: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['id', 'verdict', 'explanation'], properties: {
        id: legacy ? { type: 'string' } : { type: 'integer', enum: exercises.map((_, index) => index + 1) }, verdict: { type: 'string', enum: ['ok', 'problem', 'uncertain'] }, explanation: { type: 'string' },
      },
    } } } });
    const bodyFor = (legacy: boolean) => ({ model, instructions, input: JSON.stringify(legacy ? exercises : exercises.map((exercise, index) => ({ ...exercise, id: index + 1 }))), text: { format: { type: 'json_schema', name: 'exercise_review', strict: true, schema: schemaFor(legacy) } } });
    // Existing in-flight checkpoints must resume the original request, including its digest.
    const checkpoint = guard ? verificationCheckpoint((await this.db.verificationJob.findUniqueOrThrow({ where: { id: guard.id } })).checkpointJson) : {};
    const legacyDigest = createHash('sha256').update(JSON.stringify(bodyFor(true))).digest('hex');
    const legacyFirst = checkpoint.requests?.[step]?.digest === legacyDigest;
    for (let attempt = 0; attempt < 3; attempt++) {
      const legacy = attempt === 0 && legacyFirst;
      const raw = await this.response(bodyFor(legacy), guard, attempt === 0 ? step : `${step}-retry-${attempt}`);
      const text = raw.output_text || raw.output?.flatMap((item: any) => item.content || []).filter((part: any) => part.type === 'output_text').map((part: any) => part.text).join('');
      const results = parseJson<any>(text || '', null)?.results;
      const validIds: Array<string | number> = legacy ? ids : exercises.map((_, index) => index + 1);
      if (Array.isArray(results) && results.length === ids.length && new Set(results.map((entry: any) => entry?.id)).size === ids.length && results.every((entry: any) => validIds.includes(entry?.id) && ['ok', 'problem', 'uncertain'].includes(entry?.verdict) && typeof entry?.explanation === 'string' && (entry.verdict === 'ok' || entry.explanation.trim()))) {
        return results.map((entry: any) => {
          const index = legacy ? ids.indexOf(entry.id) : entry.id - 1;
          return { ...entry, ...exercises[index] };
        });
      }
    }
    throw new BadGatewayException('OpenAI zwróciło niepełną lub niepoprawną ocenę ćwiczeń po trzech próbach.');
  }

  private async record(id: string, hash: unknown) {
    const record = await this.db.clozeExercise.findUnique({ where: { id }, select: selectRecord });
    if (!record) throw new NotFoundException('Ćwiczenie już nie istnieje.');
    if (typeof hash !== 'string' || fingerprint(record) !== hash) throw new ConflictException('Ćwiczenie lub znaczenie zmieniło się. Odśwież wynik weryfikacji.');
    return record;
  }

  private async releaseUnapprovedAssignments(tx: Prisma.TransactionClient, record: NonNullable<Awaited<ReturnType<ExerciseVerificationService['record']>>>, status: 'preparing' | 'failed' = 'preparing') {
    const approved = record.verification?.contentHash === fingerprint(record) && ['ok', 'manual'].includes(record.verification.status);
    if (!approved) await tx.clozeAssignment.updateMany({ where: { exerciseId: record.id, status: 'ready', attempt: { is: null } }, data: { exerciseId: null, status } });
  }

  async accept(id: string, hash: unknown) {
    const record = await this.record(id, hash);
    const content = parseJson<Exercise>(record.contentJson, {} as Exercise);
    if (!this.validator.valid(content, record.lexicalSenseId, record.position)) throw new BadRequestException('Ćwiczenie ma błędną strukturę lub luki i nie może być używane. Popraw je albo usuń.');
    await this.db.$transaction(async (tx) => {
      const fresh = await tx.clozeExercise.findUnique({ where: { id }, select: selectRecord });
      if (!fresh || fingerprint(fresh) !== hash) throw new ConflictException('Ćwiczenie zmieniło się.');
      await tx.exerciseVerification.upsert({ where: { exerciseId: id }, create: { exerciseId: id, contentHash: hash as string, status: 'manual' }, update: { contentHash: hash as string, status: 'manual', explanation: '' } });
    });
    return { status: 'manual' };
  }

  async remove(id: string, hash: unknown) {
    await this.record(id, hash);
    await this.db.$transaction(async (tx) => {
      const record = await tx.clozeExercise.findUnique({ where: { id }, select: selectRecord });
      if (!record || fingerprint(record) !== hash) throw new ConflictException('Ćwiczenie zmieniło się.');
      await this.releaseUnapprovedAssignments(tx, record, 'failed');
      if (await tx.clozeAssignment.count({ where: { exerciseId: id, status: 'ready', attempt: { is: null } } })) throw new ConflictException('Ćwiczenie jest teraz przydzielone do nauki. Zakończ je przed usunięciem.');
      await tx.clozeAttempt.updateMany({ where: { exerciseId: id }, data: { deletedExerciseId: id, deletedExerciseContentJson: record.contentJson } });
      await tx.clozeAssignment.updateMany({ where: { exerciseId: id }, data: { exerciseId: null } });
      await tx.clozeExercise.delete({ where: { id } });
    }, { isolationLevel: 'Serializable' });
    return { deleted: true };
  }

  async repair(id: string, hash: unknown, guard?: { id: string; token: string }) {
    const record = await this.record(id, hash);
    const existing = record.verification?.contentHash === hash ? record.verification : null;
    const checkpoint = guard ? verificationCheckpoint((await this.db.verificationJob.findUniqueOrThrow({ where: { id: guard.id } })).checkpointJson) : {};
    if (existing && existing.repairAttempts >= 3 && !checkpoint.repairAttempt) throw new BadRequestException('Wykorzystano trzy próby poprawy. Wybierz decyzję dla ćwiczenia.');
    const original = parseJson<Exercise>(record.contentJson, {} as Exercise);
    const issue = checkpoint.repairIssue || existing?.explanation || 'Ćwiczenie nie przeszło kontroli struktury lub luk.';
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new BadGatewayException('Brak konfiguracji OPENAI_API_KEY na serwerze.');
    const model = openAiModel(true);
    const saved = await this.db.$transaction(async (tx) => {
      await this.fence(tx, guard);
      const fresh = await tx.clozeExercise.findUnique({ where: { id }, select: selectRecord });
      if (!fresh || fingerprint(fresh) !== hash || fresh.verification?.updatedAt.getTime() !== record.verification?.updatedAt.getTime()) throw new ConflictException('Ćwiczenie lub wynik zmieniły się.');
      await this.releaseUnapprovedAssignments(tx, fresh);
      if (await tx.clozeAssignment.count({ where: { exerciseId: id, status: 'ready', attempt: { is: null } } })) throw new ConflictException('Ćwiczenie jest teraz przydzielone do nauki.');
      if (guard && checkpoint.repairAttempt) {
        if (!fresh.verification || fresh.verification.contentHash !== hash || fresh.verification.repairAttempts !== checkpoint.repairAttempt) throw new ConflictException('Próba poprawy zmieniła się.');
        return fresh.verification;
      }
      const attempt = await tx.exerciseVerification.upsert({ where: { exerciseId: id },
        create: { exerciseId: id, contentHash: hash as string, status: 'problem', explanation: issue, repairAttempts: 1, previousContentJson: record.contentJson },
        update: existing ? { repairAttempts: { increment: 1 }, previousContentJson: existing.previousContentJson || record.contentJson } : { contentHash: hash as string, status: 'problem', explanation: issue, repairAttempts: 1, previousContentJson: record.contentJson } });
      if (guard) await this.checkpoint(tx, guard, state => { state.repairAttempt = attempt.repairAttempts; state.repairIssue = issue; });
      return attempt;
    }, { isolationLevel: 'Serializable' });
    const raw = await this.response({ model, instructions: 'Popraw jedno ćwiczenie włoskiego, usuwając wskazany problem. Zachowaj jego identyfikator, identyfikator znaczenia, numer pozycji i cel gramatyczny. Jeśli cel gramatyczny jest null, zachowaj null oraz pustą listę obserwacji gramatycznych. Zdanie włoskie ma być naturalne i poprawne, zgodne ze znaczeniem, a pełne tłumaczenie polskie wierne. Zwróć dokładnie jeden wynik z jednym slotem zgodnym ze schematem. Jeżeli nie umiesz poprawić, zwróć failure.', input: JSON.stringify({ meaning: record.lexicalSense, position: record.position, issue, exercise: original }), text: { format: { type: 'json_schema', name: 'exercise_repair', strict: true, schema: structuredExerciseSchema } } }, guard, 'repair');
    const output = raw.output_text || raw.output?.flatMap((item: any) => item.content || []).filter((part: any) => part.type === 'output_text').map((part: any) => part.text).join('');
    const decoded = decodeStructuredResult(parseJson(output || '', null));
    const candidate = decoded?.results.length === 1 && decoded.results[0].lexical_sense_id === record.lexicalSenseId && decoded.results[0].slots.length === 1 && decoded.results[0].slots[0].position === record.position ? decoded.results[0].slots[0].exercise : undefined;
    const content = candidate ? splitMultiwordGaps(candidate) : null;
    if (!content || content.exercise_id !== original.exercise_id || !this.validator.valid(content, record.lexicalSenseId, record.position)) {
      await this.db.$transaction(async (tx) => {
        await this.fence(tx, guard);
        await tx.exerciseVerification.updateMany({ where: { exerciseId: id, contentHash: hash as string, repairAttempts: saved.repairAttempts }, data: { explanation: 'Propozycja AI nie przeszła kontroli struktury lub celu gramatycznego.' } });
        await this.completeWork(tx, guard);
      });
      return { status: 'problem', attempts: saved.repairAttempts };
    }
    const [review] = await this.review([{ id, ...record.lexicalSense, sentences_it: textOf(content), sentence_pl: content.sentence_pl }], guard, 'repair-review');
    await this.db.$transaction(async (tx) => {
      await this.fence(tx, guard);
      const fresh = await tx.clozeExercise.findUnique({ where: { id }, select: selectRecord });
      if (!fresh || fingerprint(fresh) !== hash || fresh.verification?.repairAttempts !== saved.repairAttempts) throw new ConflictException('Ćwiczenie zmieniło się podczas poprawiania.');
      if (await tx.clozeAssignment.count({ where: { exerciseId: id, status: 'ready', attempt: { is: null } } })) throw new ConflictException('Ćwiczenie zostało przydzielone do nauki podczas poprawiania.');
      const updated = await tx.clozeExercise.update({ where: { id }, data: { contentJson: JSON.stringify(content), validationRevision: null }, select: selectRecord });
      await tx.exerciseVerification.update({ where: { exerciseId: id }, data: { contentHash: fingerprint(updated), status: review.verdict, explanation: review.explanation } });
      await this.completeWork(tx, guard);
    }, { isolationLevel: 'Serializable' });
    return { status: review.verdict, attempts: saved.repairAttempts };
  }
}
