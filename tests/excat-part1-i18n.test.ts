// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { EXCAT_LOCALES, getExcatMessages, isExcatLocale } from '../lib/excat/i18n/index';
import { getGuideIconsGlossary, getGuideShortcuts, getGuideSteps } from '../components/excat/guides/excat-guide-data';

function flattenKeys(obj: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof obj === 'string') {
    out.set(prefix, obj);
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      for (const [fk, fv] of flattenKeys(v, next)) out.set(fk, fv);
    }
  }
  return out;
}

test('Part 1: ID and EN message dictionaries share 100% keys and non-empty strings', () => {
  assert.deepEqual(EXCAT_LOCALES, ['id', 'en']);
  assert.equal(isExcatLocale('id'), true);
  assert.equal(isExcatLocale('en'), true);
  assert.equal(isExcatLocale('jp'), false);

  const idFlat = flattenKeys(getExcatMessages('id'));
  const enFlat = flattenKeys(getExcatMessages('en'));

  assert.equal(idFlat.size, enFlat.size);
  for (const [k, v] of idFlat.entries()) {
    assert.ok(v.trim().length > 0, `Empty ID value at ${k}`);
    assert.ok(enFlat.has(k), `Missing EN key ${k}`);
    assert.ok((enFlat.get(k) ?? '').trim().length > 0, `Empty EN value at ${k}`);
  }
});

test('Part 1: Bilingual 5-step guide, shortcuts, and icon glossary are populated for ID and EN', () => {
  for (const loc of EXCAT_LOCALES) {
    assert.equal(getGuideSteps(loc).length, 5);
    assert.ok(getGuideShortcuts(loc).length >= 8);
    assert.ok(getGuideIconsGlossary(loc).length >= 8);
  }
});
