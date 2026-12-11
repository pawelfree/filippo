import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, type LexicalSense } from '@prisma/client';
import { normalize, identity } from './meaning-identity';
import { validateSense, readStoredDetails, parseStored, publicSense, sameItem, equivalent, possiblyEquivalent } from './sense-domain';
import type { SenseRecord } from './meaning.types';
import type { UnitOfWork } from '../transactions/unit-of-work';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import { PrismaService } from '../database/prisma.service';
import type { MeaningCatalogPort } from './meaning-catalog.port';

@Injectable()
export class PrismaMeaningCatalog implements MeaningCatalogPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  count(unit?: UnitOfWork): Promise<number> { return (unit ? prismaTransaction(unit) : this.prisma).lexicalSense.count(); }
  async studyMeanings(ids: string[], unit?: UnitOfWork) {
    return (unit ? prismaTransaction(unit) : this.prisma).lexicalSense.findMany({ where: { id: { in: ids } }, select: { id: true, lexicalItem: true, definition: true, detailsJson: true, language: true } });
  }
  async nextNewMeaning(scheduledIds: string[], excluded: string[], unit?: UnitOfWork) {
    const unavailable = new Set([...scheduledIds, ...excluded]);
    const db = unit ? prismaTransaction(unit) : this.prisma;
    let cursor: string | undefined;
    while (true) {
      const records = await db.lexicalSense.findMany({ select: { id: true, lexicalItem: true, definition: true, detailsJson: true, language: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 100, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
      const available = records.find((row) => !unavailable.has(row.id));
      if (available) return available;
      if (records.length < 100) return null;
      cursor = records[records.length - 1].id;
    }
  }
  async newMeaningIds(scheduledIds: string[], eligibleIds: string[] | null, limit: number) {
    if (limit <= 0 || (eligibleIds && !eligibleIds.length)) return [];
    const records = await this.prisma.lexicalSense.findMany({
      where: { id: { notIn: scheduledIds, ...(eligibleIds ? { in: eligibleIds } : {}) } },
      select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: limit,
    });
    return records.map((record) => record.id);
  }
  async existingFor(items: string[]): Promise<Array<Record<string, unknown>>> {
    const wanted = new Set(items.map(normalize));
    const records = await this.prisma.lexicalSense.findMany({ where: { language: 'it' } });
    return records.filter((row) => wanted.has(normalize(row.lexicalItem))).map(publicSense);
  }
  async findInputs(items: string[]): Promise<Array<Array<Record<string, unknown>>>> {
    const records = await this.prisma.lexicalSense.findMany({ where: { language: 'it' } });
    return items.map((input) => records.filter((row) => normalize(row.lexicalItem) === normalize(input)).map(publicSense));
  }
  async matchesFor(proposals: SenseRecord[]): Promise<Array<Array<Record<string, unknown>>>> {
    const related = await this.prisma.lexicalSense.findMany({ where: { language: 'it' } });
    return proposals.map((sense) => related.filter((stored) => sameItem(stored, sense)).map((stored) => ({ ...publicSense(stored), equivalent: equivalent(stored, sense), possible: possiblyEquivalent(stored, sense) })));
  }
  proposalValidationError(record: unknown): string | null {
    if (validateSense(record)) return null;
    const issue = validateSense.errors?.[0];
    const field = issue?.instancePath?.replace(/^\//, '') || 'rekord';
    return `${field}: ${issue?.message || 'niepoprawne dane'}`;
  }
  async saveProposal(unit: UnitOfWork, record: SenseRecord, confirmedDistinct: boolean): Promise<Record<string, unknown>> {
    const tx = prismaTransaction(unit);
    const candidates = await tx.lexicalSense.findMany({ where: { language: 'it' } });
    const duplicate = candidates.find((candidate) => equivalent(candidate, record));
    if (duplicate) return { status: 'conflict', id: duplicate.id };
    const possible = candidates.filter((candidate) => possiblyEquivalent(candidate, record));
    if (possible.length && !confirmedDistinct) return { status: 'review_required', existing: possible.map(publicSense) };
    const stored = await tx.lexicalSense.create({ data: { language: record.language, lexicalItem: record.lexical_item_it, definition: record.definition_it, detailsJson: JSON.stringify(record), identityKey: identity(record) } });
    return { status: 'saved', id: stored.id };
  }
  async list(pageInput?: string, searchInput?: string): Promise<{ items: Array<Record<string, unknown>>; page: number; pageSize: number; total: number; totalPages: number }> {
    if (pageInput !== undefined && (!/^[1-9]\d*$/.test(pageInput) || !Number.isSafeInteger(Number(pageInput)))) throw new BadRequestException('Numer strony musi być dodatnią liczbą całkowitą.');
    if (searchInput !== undefined && (typeof searchInput !== 'string' || searchInput.length > 150)) throw new BadRequestException('Filtr może mieć najwyżej 150 znaków.');
    const requestedPage = pageInput === undefined ? 1 : Number(pageInput);
    const pageSize = 10;
    const search = searchInput?.trim();
    try {
      const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
      const table = Prisma.raw(`"${schema.replace(/"/g, '""')}"."LexicalSense"`);
      const filter = search ? Prisma.sql`language = 'it' AND (
        position(lower(${search}) in lower("lexicalItem")) > 0 OR
        position(lower(${search}) in lower(definition)) > 0 OR
        position(lower(${search}) in lower(CASE WHEN pg_input_is_valid("detailsJson", 'json') THEN COALESCE("detailsJson"::json->>'definition_pl', '') ELSE '' END)) > 0
      )` : Prisma.sql`language = 'it'`;
      const [{ total: count }] = await this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`SELECT count(*) AS total FROM ${table} WHERE ${filter}`);
      const total = Number(count);
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const ids = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT id FROM ${table} WHERE ${filter} ORDER BY "createdAt" DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`);
      const byId = await this.prisma.lexicalSense.findMany({ where: { id: { in: ids.map((item) => item.id) } } });
      const recordsById = new Map(byId.map((record) => [record.id, record]));
      const records = ids.map(({ id }) => recordsById.get(id)).filter((record): record is LexicalSense => !!record);
      return { items: records.map((record) => ({ ...publicSense(record), details: readStoredDetails(record), createdAt: record.createdAt, editable: !!parseStored(record) })), page, pageSize, total, totalPages };
    } catch { throw new ServiceUnavailableException('Baza danych jest chwilowo niedostępna. Spróbuj ponownie.'); }
  }

  async update(id: string, body: { definition_it?: unknown; definition_pl?: unknown }): Promise<Record<string, unknown>> {
    if (typeof body?.definition_it !== 'string' || typeof body?.definition_pl !== 'string') throw new BadRequestException('Podaj włoskie i polskie wyjaśnienie.');
    const definitionIt = body.definition_it.trim();
    const definitionPl = body.definition_pl.trim();
    if (!definitionIt || !definitionPl || definitionIt.length > 2000 || definitionPl.length > 2000) throw new BadRequestException('Wyjaśnienia muszą mieć od 1 do 2000 znaków.');
    let current: LexicalSense | null;
    try { current = await this.prisma.lexicalSense.findUnique({ where: { id } }); }
    catch { throw new ServiceUnavailableException('Baza danych jest chwilowo niedostępna. Spróbuj ponownie.'); }
    if (!current) throw new NotFoundException('Nie znaleziono LexicalSense.');
    const details = parseStored(current);
    if (!details) throw new BadRequestException('Ten LexicalSense nie ma poprawnego pełnego JSON-a i nie może być edytowany na tej stronie.');
    const updatedDetails = { ...details, definition_it: definitionIt, definition_pl: definitionPl };
    if (!validateSense(updatedDetails)) throw new BadRequestException('Zmienione wyjaśnienie nie spełnia kontraktu LexicalSense.');
    try {
      const updated = await this.prisma.lexicalSense.update({ where: { id }, data: {
        definition: definitionIt, detailsJson: JSON.stringify(updatedDetails), identityKey: identity(updatedDetails),
      } });
      return { ...publicSense(updated), createdAt: updated.createdAt, editable: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Takie znaczenie jest już zapisane.');
      throw new ServiceUnavailableException('Nie udało się zapisać zmian. Spróbuj ponownie.');
    }
  }

  async remove(id: string): Promise<{ id: string }> {
    try {
      await this.prisma.lexicalSense.delete({ where: { id } });
      return { id };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') throw new NotFoundException('Nie znaleziono LexicalSense.');
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') throw new ConflictException('Nie można usunąć znaczenia powiązanego z zadaniami lub powtórkami.');
      throw new ServiceUnavailableException('Nie udało się usunąć znaczenia. Spróbuj ponownie.');
    }
  }

}
