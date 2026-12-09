import type { GenerationContextPort } from '../exercise-generation/generation-context.port';
import type { GrammarTaxonomyPort } from '../taxonomy/taxonomy.port';
import type { GrammarProfilePort } from './profile.port';
export class ProfileTaxonomyContext implements GenerationContextPort {
  constructor(private readonly profile: GrammarProfilePort, private readonly taxonomy: GrammarTaxonomyPort) {}
  async get() {
    return { taxonomy: this.taxonomy.getAll() as unknown as Record<string, any>, taxonomyHash: this.taxonomy.contentHash(), profile: await this.profile.getProfile() };
  }
}
