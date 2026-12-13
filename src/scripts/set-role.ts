/**
 * Sets a user's roles from the command line, e.g. to create the first admin.
 *
 *   npm run user:role -- <username> <role> [role...]
 *   npm run user:role:prod -- <username> <role> [role...]   (compiled, in Docker)
 *
 * Roles: viewer, editor, admin. The given roles replace the current ones.
 */
import dataSource from '../data-source';
import { In } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { RoleName, isRoleName } from '../auth/roles/role-name.enum';
import { normalizeIdentifier } from '../common/transformers/normalize-identifier';

async function main(): Promise<void> {
  const [rawUsername, ...roleArgs] = process.argv.slice(2);
  const username = rawUsername && normalizeIdentifier(rawUsername);
  const valid = Object.values(RoleName).join(', ');

  if (!username || roleArgs.length === 0) {
    throw new Error(
      `Usage: user:role -- <username> <role> [role...] (${valid})`,
    );
  }
  const invalid = roleArgs.filter((r) => !isRoleName(r));
  if (invalid.length > 0) {
    throw new Error(`Unknown role(s): ${invalid.join(', ')}. Use: ${valid}`);
  }

  // Print only errors and the result, not every SQL query
  dataSource.setOptions({ logging: ['error'] });
  await dataSource.initialize();
  try {
    const users = dataSource.getRepository(User);
    const user = await users.findOne({
      where: { username },
      relations: ['roles'],
    });
    if (!user) {
      throw new Error(`User "${username}" not found`);
    }

    const names = [...new Set(roleArgs)];
    const roles = await dataSource
      .getRepository(Role)
      .find({ where: { name: In(names) } });
    if (roles.length !== names.length) {
      throw new Error('Roles missing from the database: run migrations first');
    }

    user.roles = roles;
    await users.save(user);
    console.log(`${username}: ${names.join(', ')}`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
