import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadTaxonomy } from './taxonomy.loader';
import type { Taxonomy } from './taxonomy.types';

@Injectable()
export class TaxonomyService {
  private readonly taxonomy: Taxonomy = loadTaxonomy();
  private readonly hash = createHash('sha256').update(readFileSync(join(process.cwd(), '.ai/docs/grammar_taxonomy/taxonomy.json'))).digest('hex');

  contentHash(): string { return this.hash; }

  getAll(): Taxonomy {
    return this.taxonomy;
  }
}
