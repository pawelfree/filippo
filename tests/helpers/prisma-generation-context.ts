import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../../src/database/prisma.service';
import { readGrammarProfile } from '../../src/profile/grammar-observations';
import type { CompetenceProfile } from '../../src/profile/profile.types';
import type { GenerationContextPort } from '../../src/exercise-generation/generation-context.port';

const taxonomyText = readFileSync(join(process.cwd(), '.ai/docs/grammar_taxonomy/taxonomy.json'));
const taxonomy = JSON.parse(taxonomyText.toString()) as Record<string, any>;
const baseline = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/competence_profile/profile.json'), 'utf8')) as CompetenceProfile;
const taxonomyHash = createHash('sha256').update(taxonomyText).digest('hex');
export class PrismaGenerationContext implements GenerationContextPort {
  constructor(private readonly prisma: PrismaService) {}
  async get() { return { taxonomy, taxonomyHash, profile: await readGrammarProfile(this.prisma, baseline) }; }
}
