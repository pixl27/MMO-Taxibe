// `pnpm validate`: checks every config file against its schema and every translation file
// against the supported languages. Exits with code 1 and a list of problems if anything is wrong.
import { validateSharedData } from '../src/node.ts';

const report = await validateSharedData();

if (report.problems.length > 0) {
  console.error(`Shared data has ${report.problems.length} problem(s):\n`);
  for (const problem of report.problems) console.error(`- ${problem}\n`);
  process.exitCode = 1;
} else {
  console.info(
    `Shared data OK: ${report.configDomains} config domain(s), ${report.translationFiles} translation file(s), ${report.dataFiles} data file(s).`,
  );
}
