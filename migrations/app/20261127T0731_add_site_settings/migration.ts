#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/33d6608fb8f274999fabab1703f03450c4985261fdf5976bcecd3cbf0bf9338d/contract';
import startContract from '../../snapshots/33d6608fb8f274999fabab1703f03450c4985261fdf5976bcecd3cbf0bf9338d/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a57e21f32a63563abdd5eaaadf362d8605621233654f9dd9e822cfdf0bffb0ba/contract';
import endContract from '../../snapshots/a57e21f32a63563abdd5eaaadf362d8605621233654f9dd9e822cfdf0bffb0ba/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'SiteSetting',
        columns: [
          col('facebookUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', {
            notNull: true,
            default: lit('default'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('instagramUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('logoPath', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('tiktokUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('whatsappPhone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'SiteSetting' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
