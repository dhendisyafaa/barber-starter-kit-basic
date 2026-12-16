#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0d4f032bbac2279e0713649424c67be93a08b3a09ddd6eb6390e44d1bf92cec4/contract';
import startContract from '../../snapshots/0d4f032bbac2279e0713649424c67be93a08b3a09ddd6eb6390e44d1bf92cec4/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7b381d48495f4e056d8a8a838ec74051195f9e11aa5b0619f72a1d3671ab54bd/contract';
import endContract from '../../snapshots/7b381d48495f4e056d8a8a838ec74051195f9e11aa5b0619f72a1d3671ab54bd/contract.json' with { type: 'json' };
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
