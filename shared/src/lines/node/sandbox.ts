// Lines sandbox (M6): validates the real line data and prints display names, stops and routes.
// Run: pnpm --filter @taxibe/shared sandbox:lines
import { buildCatalogs, createTranslator } from '../../core/i18n.ts';
import { loadModuleData } from '../../core/node/data-files.ts';
import { sharedPaths } from '../../core/node/paths.ts';
import { readTranslationFiles } from '../../core/node/translation-files.ts';
import { variantDisplayName, variantParts } from '../display.ts';
import { allVariants, linesFromFiles } from '../lines.ts';
import { routeLengthMeters } from '../route.ts';

const METERS_PER_KM = 1000;

const data = linesFromFiles(await loadModuleData('lines'));
const translations = await readTranslationFiles(sharedPaths.i18n);
const catalogs = buildCatalogs(translations.files);

console.info(
  `Mark types: ${data.registry.markTypes.map((t) => `${t.key} (${t.kind})`).join(', ')}`,
);
console.info(`Line families: ${data.families.length}, variants: ${allVariants(data).length}\n`);

for (const language of Object.keys(catalogs).sort()) {
  const i18n = createTranslator({ catalogs, language, fallbackLanguage: language });
  const translate = (key: string) => (i18n.has(key) ? i18n.t(key) : undefined);
  console.info(`[${language}]`);
  for (const { family, variant } of allVariants(data)) {
    const parts = variantParts(family, variant, data.registry, translate)
      .map((p) => (p.displayColor ? `${p.text}(${p.displayColor})` : p.text))
      .join(' + ');
    console.info(
      `  ${variant.id.padEnd(10)} "${variantDisplayName(family, variant, data.registry, translate)}"  signboard: ${parts}`,
    );
  }
}

console.info('');
for (const { variant } of allVariants(data)) {
  const km = (routeLengthMeters(variant.route) / METERS_PER_KM).toFixed(2);
  console.info(
    `${variant.id}: ${variant.route.kind}, ${km} km, fare ${variant.fare} Ar, cap ${variant.busCap} buses`,
  );
  console.info(`  stops: ${variant.stops.map((s) => s.name).join(' → ')}`);
}
