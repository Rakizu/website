import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getGroupedAdminNav,
  resolveAdminPageMeta,
} from '@/lib/auth/staff-utils';

test('writer only receives Redaksi & Media and Pengaturan & Akses groups (5 allowed routes)', () => {
  const groups = getGroupedAdminNav('writer', true);
  assert.deepEqual(
    groups.map((g) => g.id),
    ['redaksi-media', 'pengaturan-akses']
  );

  const hrefs = groups.flatMap((g) => g.items.map((item) => item.href));
  assert.deepEqual(hrefs, [
    '/admin/artikel',
    '/admin/studio-foto',
    '/admin/studio-video',
    '/admin/profil',
    '/admin/panduan',
  ]);
});

test('publisher receives all 4 functional groups and respects hasSpmbAccess flag', () => {
  const withoutSpmb = getGroupedAdminNav('publisher', false);
  assert.deepEqual(
    withoutSpmb.map((g) => g.label),
    ['Redaksi & Media', 'Data Sekolah', 'Tampilan Website', 'Pengaturan & Akses']
  );
  const hrefsNoSpmb = withoutSpmb.flatMap((g) => g.items.map((item) => item.href));
  assert.equal(hrefsNoSpmb.length, 12);
  assert.equal(hrefsNoSpmb.includes('/spmb/panitia'), false);
  assert.equal(withoutSpmb[0].items[1].href, '/admin/studio-foto');
  assert.equal(withoutSpmb[0].items[2].href, '/admin/studio-video');

  const withSpmb = getGroupedAdminNav('publisher', true);
  const hrefsWithSpmb = withSpmb.flatMap((g) => g.items.map((item) => item.href));
  assert.equal(hrefsWithSpmb.length, 13);
  assert.equal(hrefsWithSpmb.includes('/spmb/panitia'), true);
});

test('resolveAdminPageMeta matches exact and nested admin routes accurately', () => {
  const studio = resolveAdminPageMeta('/admin/studio-foto');
  assert.equal(studio.title, 'Studio Foto');
  assert.equal(studio.groupLabel, 'Redaksi & Media');

  const videoStudio = resolveAdminPageMeta('/admin/studio-video');
  assert.equal(videoStudio.title, 'Studio Video');
  assert.equal(videoStudio.groupLabel, 'Redaksi & Media');

  const nestedGuru = resolveAdminPageMeta('/admin/guru/editor/new');
  assert.equal(nestedGuru.title, 'Pendidik');
  assert.equal(nestedGuru.groupLabel, 'Data Sekolah');

  const fallback = resolveAdminPageMeta('/admin');
  assert.equal(fallback.title, 'Studio CMS');
});
