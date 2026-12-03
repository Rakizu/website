import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const DEFAULT_PREPARATION_MESSAGE =
  'Portal pendaftaran online sedang dalam tahap persiapan akhir oleh panitia. Silakan hubungi tim pelayanan kami melalui WhatsApp untuk informasi jadwal pembukaan gelombang.';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return {};
  return fs
    .readFileSync(envPath, 'utf8')
    .split('\n')
    .reduce((acc, line) => {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (m) {
        acc[m[1].trim()] = m[2].trim().replace(/^['"]|['"]$/g, '');
      }
      return acc;
    }, {});
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib tersedia.');
  }

  const sb = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: settingsRows, error: fetchErr } = await sb
    .from('cms_site_settings')
    .select('key, value')
    .in('key', ['sekolah', 'spmb_config']);
  if (fetchErr) throw fetchErr;

  const settingsMap = new Map((settingsRows || []).map((r) => [r.key, r.value || {}]));

  const prevSekolah = settingsMap.get('sekolah') || {};
  const nextSekolah = {
    ...prevSekolah,
    tahunAjaran: '2027/2028',
  };

  const prevSpmbConfig = settingsMap.get('spmb_config') || {};
  const nextSpmbConfig = {
    ...prevSpmbConfig,
    emailKontak: 'smpitthoriquljannah@gmail.com',
    deskripsi:
      'Pendaftaran siswa baru dibuka setiap tahun ajaran. Hubungi tim pelayanan resmi kami untuk jadwal gelombang dan informasi kuota terkini.',
  };

  const { error: updCmsErr } = await sb.from('cms_site_settings').upsert(
    [
      { key: 'sekolah', value: nextSekolah },
      { key: 'spmb_config', value: nextSpmbConfig },
    ],
    { onConflict: 'key' }
  );
  if (updCmsErr) throw updCmsErr;

  const { data: activeYear, error: yearErr } = await sb
    .from('spmb_academic_years')
    .select('id, code, school_settings')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (yearErr) throw yearErr;

  let syncedYearCode = null;
  if (activeYear) {
    const prevYearSettings = activeYear.school_settings || {};
    const nextYearSettings = {
      ...prevYearSettings,
      mode_persiapan: true,
      pesan_persiapan:
        typeof prevYearSettings.pesan_persiapan === 'string' && prevYearSettings.pesan_persiapan.trim()
          ? prevYearSettings.pesan_persiapan.trim()
          : DEFAULT_PREPARATION_MESSAGE,
    };
    const { error: updYearErr } = await sb
      .from('spmb_academic_years')
      .update({ school_settings: nextYearSettings })
      .eq('id', activeYear.id);
    if (updYearErr) throw updYearErr;
    syncedYearCode = activeYear.code;
  }

  const collections = [
    'cms_articles',
    'cms_teachers',
    'cms_facilities',
    'cms_extracurriculars',
    'cms_achievements',
  ];
  const counts = {};
  for (const tbl of collections) {
    const { count, error } = await sb.from(tbl).select('*', { count: 'exact', head: true });
    counts[tbl] = error ? `ERR:${error.message}` : count;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        cms: {
          tahunAjaran: nextSekolah.tahunAjaran,
          emailKontak: nextSpmbConfig.emailKontak,
        },
        spmb: {
          activeYearCode: syncedYearCode,
          mode_persiapan: true,
        },
        preservedCollections: counts,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[sync-release-readiness] failed:', err);
  process.exit(1);
});
