#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/94360825afdc1e79e3c97adc0d056e2da9c5cd8a90069b4bb35097d6a5af5a9a/contract';
import startContract from '../../snapshots/94360825afdc1e79e3c97adc0d056e2da9c5cd8a90069b4bb35097d6a5af5a9a/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a6cf2fd9ea87a27169637326799bb9694aff102c646064a1d5c72c4f83b6cbfe/contract';
import endContract from '../../snapshots/a6cf2fd9ea87a27169637326799bb9694aff102c646064a1d5c72c4f83b6cbfe/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      ...this.renameColumn({
        schema: 'public',
        table: 'Service',
        column: 'priceRupiah',
        to: 'priceMinor',
      }),
      ...this.renameColumn({
        schema: 'public',
        table: 'BookingItem',
        column: 'unitPriceRupiahSnapshot',
        to: 'unitPriceMinorSnapshot',
      }),
      ...this.renameColumn({
        schema: 'public',
        table: 'Transaction',
        column: 'totalAmountRupiah',
        to: 'totalAmountMinor',
      }),
      ...this.renameColumn({
        schema: 'public',
        table: 'TransactionItem',
        column: 'unitPriceRupiahSnapshot',
        to: 'unitPriceMinorSnapshot',
      }),
      ...this.renameColumn({
        schema: 'public',
        table: 'Payment',
        column: 'amountRupiah',
        to: 'amountMinor',
      }),
      this.addColumn({
        schema: 'public',
        table: 'Booking',
        column: col('currency', 'text', {
          notNull: true,
          default: lit('IDR'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Branch',
        column: col('timezone', 'text', {
          notNull: true,
          default: lit('Asia/Jakarta'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('currency', 'text', {
          notNull: true,
          default: lit('IDR'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('currency', 'text', {
          notNull: true,
          default: lit('IDR'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SiteSetting',
        column: col('locale', 'text', {
          notNull: true,
          default: lit('id-ID'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Transaction',
        column: col('currency', 'text', {
          notNull: true,
          default: lit('IDR'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
