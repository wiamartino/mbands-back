// Runs the e2e tests against the throwaway "db-test" compose service:
// starts it, runs jest, then removes it, also when the tests fail.
// Plain Node, so it works the same on Windows, macOS and Linux.
const { spawnSync } = require('child_process');

const compose = (...args) =>
  spawnSync('docker', ['compose', '--profile', 'test', ...args], {
    stdio: 'inherit',
  });

const up = compose('up', '-d', '--wait', 'db-test');
if (up.status !== 0) {
  console.error('Could not start the test database (is Docker running?)');
  process.exit(up.status ?? 1);
}

let status = 1;
try {
  const jest = spawnSync(
    process.execPath,
    [require.resolve('jest/bin/jest'), '--config', './test/jest-e2e.json'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://postgres:postgres@localhost:5433/mbands_test',
      },
    },
  );
  status = jest.status ?? 1;
} finally {
  compose('rm', '--stop', '--force', '--volumes', 'db-test');
}
process.exit(status);
