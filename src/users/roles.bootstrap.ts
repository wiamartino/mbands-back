import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Role } from './entities/role.entity';
import { RoleName } from '../auth/roles/role-name.enum';

const DESCRIPTIONS: Record<RoleName, string> = {
  [RoleName.Viewer]: 'Read access to all resources',
  [RoleName.Editor]:
    'Viewer, plus create and update bands, albums, songs, members and events',
  [RoleName.Admin]:
    'Editor, plus delete resources, manage countries and manage users',
};

/**
 * Makes sure the built-in roles exist at startup. Migrations create them
 * too; this also covers databases built by schema sync (tests).
 */
@Injectable()
export class RolesBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger(RolesBootstrap.name);

  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    const rows = Object.values(RoleName).map((name) => ({
      name,
      description: DESCRIPTIONS[name],
    }));
    await this.dataSource
      .createQueryBuilder()
      .insert()
      .into(Role)
      .values(rows)
      .orIgnore()
      .execute();
    this.logger.debug('Built-in roles are present');
  }
}
