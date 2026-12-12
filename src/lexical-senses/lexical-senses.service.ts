import { BadRequestException, ConflictException, Injectable, Inject, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { hasMissingSourceUrl, missingSourceUrlWarning } from '../meaning-generation/openai-meaning-rules';
import { PrismaService } from '../database/prisma.service';
import { normalize } from '../meaning-catalog/meaning-identity';
import type { SenseRecord } from '../meaning-catalog/meaning.types';
import { MEANING_CATALOG, type MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import { MEANING_JOB_STORE, type MeaningJobStore } from '../meaning-generation/meaning-job-store.port';
import { MEANING_GENERATOR, type MeaningGeneratorPort } from '../meaning-generation/meaning-generator.port';

@Injectable()
export class LexicalSensesService {
  private readonly checks = new Map<string, { items: string[]; expires: number }>();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(MEANING_GENERATOR) private readonly generator: MeaningGeneratorPort, @Inject(MEANING_CATALOG) private readonly catalog: MeaningCatalogPort, @Inject(MEANING_JOB_STORE) private readonly jobs: MeaningJobStore) {}

  async createGenerationJob(body: { checkId?: unknown; items?: unknown }): Promise<{ id: string; status: string }> {
    this.pruneExpired();
    const items = this.verifiedItems(body);
    try {
      return await this.jobs.create(items);
    } catch { throw new ServiceUnavailableException('Nie udało się zlecić generowania. Spróbuj ponownie.'); }
  }

  async generationJobs(): Promise<Array<Record<string, unknown>>> {
    try {
      return await this.jobs.list();
    } catch { throw new ServiceUnavailableException('Nie udało się odczytać zadań generowania.'); }
  }

  async retryGenerationJob(id: string): Promise<{ id: string; status: string }> {
    return this.jobs.retry(id);
  }

  async generationProposals(): Promise<Array<Record<string, unknown>>> {
    const proposals = await this.jobs.proposals();
    const related = await this.catalog.matchesFor(proposals.map((proposal) => JSON.parse(proposal.senseJson) as SenseRecord));
    return proposals.map((proposal, index) => {
      const sense = JSON.parse(proposal.senseJson) as SenseRecord;
      const savedWarnings: Array<{ warnings: string[]; [key: string]: unknown }> = proposal.validationWarningsJson ? JSON.parse(proposal.validationWarningsJson) : [];
      const urlStillMissing = !sense.evidence || !Object.keys(sense.evidence).length || hasMissingSourceUrl(sense);
      const validationWarnings = urlStillMissing ? savedWarnings : savedWarnings.map((entry) => ({
        ...entry, warnings: entry.warnings.filter((warning) => warning !== missingSourceUrlWarning),
      })).filter((entry) => entry.warnings.length > 0);
      return { id: proposal.id, jobId: proposal.jobId, ...sense, validationWarnings, matches: related[index] };
    });
  }

  async saveGenerationProposal(id: string, body: { definition_pl?: unknown; confirmedDistinct?: unknown }): Promise<Record<string, unknown>> {
    if (typeof body?.definition_pl !== 'string' || !body.definition_pl.trim() || body.definition_pl.length > 2000 || (body.confirmedDistinct !== undefined && typeof body.confirmedDistinct !== 'boolean')) {
      throw new BadRequestException('Podaj poprawne polskie objaśnienie.');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const proposal = await this.jobs.proposal(prismaUnitOfWork(tx), id);
        if (!proposal) throw new NotFoundException('Nie znaleziono propozycji.');
        const record = { ...JSON.parse(proposal.senseJson) as SenseRecord, definition_pl: (body.definition_pl as string).trim() };
        const invalid = this.catalog.proposalValidationError(record);
        if (invalid) throw new BadRequestException(`Nie można zapisać znaczenia (${invalid}).`);
        const result = await this.catalog.saveProposal(prismaUnitOfWork(tx), record, !!body.confirmedDistinct);
        if (result.status !== 'saved') return result;
        await this.jobs.deleteProposal(prismaUnitOfWork(tx), id);
        return result;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2002' || error.code === 'P2034')) return { status: 'conflict' };
      throw new ServiceUnavailableException('Nie udało się zapisać do bazy. Spróbuj ponownie.');
    }
  }

  async rejectGenerationProposal(id: string): Promise<void> {
    await this.jobs.reject(id);
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, value] of this.checks) if (value.expires < now) this.checks.delete(key);
  }

  private cleanItems(value: unknown): string[] {
    if (!Array.isArray(value) || value.length < 1 || value.length > 30 || !value.every((item) => typeof item === 'string')) {
      throw new BadRequestException('Podaj od 1 do 30 włoskich słów lub wyrażeń.');
    }
    const items = value.map((item: string) => item.trim().replace(/\s+/g, ' '));
    if (items.some((item) => !item || item.length > 150) || new Set(items.map(normalize)).size !== items.length) {
      throw new BadRequestException('Usuń puste i powtórzone pozycje; każda może mieć maksymalnie 150 znaków.');
    }
    return items;
  }

  async check(body: { items?: unknown }): Promise<Record<string, unknown>> {
    this.pruneExpired();
    const items = this.cleanItems(body?.items);
    let existing: Array<Record<string, unknown>[]>;
    try { existing = await this.catalog.findInputs(items); }
    catch { throw new ServiceUnavailableException('Baza danych jest chwilowo niedostępna. Spróbuj ponownie.'); }
    const checkId = randomUUID();
    this.checks.set(checkId, { items, expires: Date.now() + 15 * 60_000 });
    return {
      checkId,
      items: items.map((input, index) => ({ input, existing: existing[index] })),
    };
  }

  list(page?: string, search?: string) { return this.catalog.list(page, search); }
  update(id: string, body: { definition_it?: unknown; definition_pl?: unknown }) { return this.catalog.update(id, body); }
  remove(id: string) { return this.catalog.remove(id); }

  private verifiedItems(body: { checkId?: unknown; items?: unknown }): string[] {
    const items = this.cleanItems(body?.items);
    const checked = typeof body.checkId === 'string' ? this.checks.get(body.checkId) : undefined;
    if (!checked || checked.expires < Date.now() || JSON.stringify(checked.items) !== JSON.stringify(items)) {
      throw new BadRequestException('Lista zmieniła się lub sprawdzenie wygasło. Sprawdź ją ponownie.');
    }
    return items;
  }

  async generate(items: string[]) { return this.generator.generate(items); }

}
