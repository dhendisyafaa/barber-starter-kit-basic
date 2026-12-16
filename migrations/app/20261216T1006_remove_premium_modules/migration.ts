#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/94360825afdc1e79e3c97adc0d056e2da9c5cd8a90069b4bb35097d6a5af5a9a/contract';
import endContract from '../../snapshots/94360825afdc1e79e3c97adc0d056e2da9c5cd8a90069b4bb35097d6a5af5a9a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a8ea995fc99ce7aa0aede4e7e6e28931effa3220c9c80ad58b84311bd7cbc4eb/contract';
import startContract from '../../snapshots/a8ea995fc99ce7aa0aede4e7e6e28931effa3220c9c80ad58b84311bd7cbc4eb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropTable({ schema: 'public', table: 'ApplicationDocument' }),
      this.dropTable({ schema: 'public', table: 'HaircutModel' }),
      this.dropTable({ schema: 'public', table: 'JobApplicationStatusEvent' }),
      this.dropTable({ schema: 'public', table: 'JobApplication' }),
      this.dropTable({ schema: 'public', table: 'CareerVacancy' }),
      this.dropTable({ schema: 'public', table: 'MembershipPointPolicy' }),
      this.dropTable({ schema: 'public', table: 'MembershipPointTransaction' }),
      this.dropTable({ schema: 'public', table: 'Membership' }),
      this.dropTable({ schema: 'public', table: 'SiteContent' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
