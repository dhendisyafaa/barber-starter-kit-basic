#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/a57e21f32a63563abdd5eaaadf362d8605621233654f9dd9e822cfdf0bffb0ba/contract';
import startContract from '../../snapshots/a57e21f32a63563abdd5eaaadf362d8605621233654f9dd9e822cfdf0bffb0ba/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a8ea995fc99ce7aa0aede4e7e6e28931effa3220c9c80ad58b84311bd7cbc4eb/contract';
import endContract from '../../snapshots/a8ea995fc99ce7aa0aede4e7e6e28931effa3220c9c80ad58b84311bd7cbc4eb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('accentColor', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('businessName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('contactEmail', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('contactPhone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('primaryColor', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('tagline', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
