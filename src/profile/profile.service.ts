import { Inject, Injectable } from '@nestjs/common';
import { TaxonomyService } from '../taxonomy/taxonomy.service';
import { loadCompetenceProfile } from './profile.loader';
import type { CompetenceProfile } from './profile.types';
import { PrismaService } from '../database/prisma.service';
import { readGrammarProfile } from './grammar-observations';

@Injectable()
export class ProfileService {
  private readonly profile: CompetenceProfile;

  constructor(@Inject(TaxonomyService) taxonomyService: TaxonomyService, @Inject(PrismaService) private readonly prisma: PrismaService) {
    this.profile = loadCompetenceProfile(taxonomyService.getAll());
  }

  async getProfile(): Promise<CompetenceProfile> {
    return readGrammarProfile(this.prisma, this.profile);
  }
}
