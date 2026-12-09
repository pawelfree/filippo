import { Inject, Injectable } from '@nestjs/common';
import { GRAMMAR_TAXONOMY, type GrammarTaxonomyPort } from '../taxonomy/taxonomy.port';
import { loadCompetenceProfile } from './profile.loader';
import type { CompetenceProfile } from './profile.types';
import { PrismaService } from '../database/prisma.service';
import { readGrammarProfile } from './grammar-observations';

@Injectable()
export class ProfileService {
  private readonly profile: CompetenceProfile;

  constructor(@Inject(GRAMMAR_TAXONOMY) taxonomyService: GrammarTaxonomyPort, @Inject(PrismaService) private readonly prisma: PrismaService) {
    this.profile = loadCompetenceProfile(taxonomyService.getAll());
  }

  baseline(): CompetenceProfile { return structuredClone(this.profile); }

  async getProfile(): Promise<CompetenceProfile> {
    return readGrammarProfile(this.prisma, this.profile);
  }
}
