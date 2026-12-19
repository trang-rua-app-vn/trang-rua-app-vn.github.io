// B-165: the app opens with no network, once it has been opened online one time.
//
// tool/offline.py fills in BUILD (the build's version tag, the same ?v= as its entry files) and SHELL (every file the
// app needs to start: index.html, the entry files with their ?v=, Flutter's engine, fonts, pictures, the pack index)
// when tool/build_web.sh makes a build. In the source folder (flutter run) the placeholders stay and nothing is cached.
//
// - Install: every SHELL file goes into the cache of this build. One that cannot be fetched stops the install, so a
//   half-filled cache never takes over from a full one.
// - Opening the app (a navigation): the network first, so a new build shows as soon as it is out; with no network, or
//   none within NAV_WAIT_MS, the index.html of this build.
// - Any other file of the site: from the cache when it is there; else from the network, and kept (content packs,
//   figures and the like, fetched as the student uses them).
// - Activate: the caches of older builds are removed.
// - A message {kept: [urls]} from the page (index.html, once the first frame is up): those files, which the page
//   fetched before this worker had it, go into the cache too. That is how the one engine file this browser uses
//   (canvaskit/chromium/… or canvaskit/…, 4–7 MB each) is kept, without fetching the others.
// Only the app's own files are handled: those in SHELL and under assets/ and canvaskit/. Another app under this one's
// folder (admin/ beside the tester's app) is left to its own worker.
'use strict';

const BUILD = '1797638307';
const SHELL = [
".last_build_id",
"assets/AssetManifest.bin",
"assets/AssetManifest.bin.json",
"assets/FontManifest.json",
"assets/assets/apps/facebook.svg",
"assets/assets/apps/instagram.svg",
"assets/assets/apps/messenger.svg",
"assets/assets/apps/threads.svg",
"assets/assets/apps/tiktok.svg",
"assets/assets/apps/youtube.svg",
"assets/assets/apps/zalo.svg",
"assets/assets/content/pack/index.json",
"assets/assets/content_demo/dia_tu_nhien.json",
"assets/assets/content_demo/en/titles.json",
"assets/assets/content_demo/index.json",
"assets/assets/content_demo/kien_thuc/toan.tich_phan.json",
"assets/assets/content_demo/kien_thuc_en/toan.tich_phan.json",
"assets/assets/content_demo/su_khang_chien.json",
"assets/assets/content_demo/toan_ham_so.json",
"assets/assets/content_demo/toan_oxyz.json",
"assets/assets/content_demo/toan_thong_ke.json",
"assets/assets/content_demo/toan_tich_phan.json",
"assets/assets/content_demo/toan_xac_suat.json",
"assets/assets/fonts/BeVietnamPro-Black.ttf",
"assets/assets/fonts/BeVietnamPro-Bold.ttf",
"assets/assets/fonts/BeVietnamPro-ExtraBold.ttf",
"assets/assets/fonts/BeVietnamPro-Regular.ttf",
"assets/assets/fonts/BeVietnamPro-SemiBold.ttf",
"assets/assets/fonts/FzDucThuyThuPhap-Free.ttf",
"assets/assets/fonts/JetBrainsMono-Regular.ttf",
"assets/assets/fonts/OFL-BeVietnamPro.txt",
"assets/assets/fonts/OFL-JetBrainsMono.txt",
"assets/assets/icons/cuon_tri_an.webp",
"assets/assets/icons/den_dau.svg",
"assets/assets/icons/diem.svg",
"assets/assets/icons/duoc.svg",
"assets/assets/icons/leu_chong.webp",
"assets/assets/icons/phong_bao.webp",
"assets/assets/icons/phong_bao_mo.webp",
"assets/assets/icons/rua_doi_bia.png",
"assets/assets/legal/chinh_sach_quyen_rieng_tu.md",
"assets/assets/legal/dieu_khoan_su_dung.md",
"assets/assets/legal/ho_tro.md",
"assets/assets/legal/xoa_tai_khoan.md",
"assets/assets/map/landmark_ao_dai_trang.svg",
"assets/assets/map/landmark_bitexco.svg",
"assets/assets/map/landmark_cau_doi.svg",
"assets/assets/map/landmark_cho_ben_thanh.svg",
"assets/assets/map/landmark_con_rua.svg",
"assets/assets/map/landmark_dinh_doc_lap.svg",
"assets/assets/map/landmark_ganh_hang_rong.svg",
"assets/assets/map/landmark_ho_van.svg",
"assets/assets/map/landmark_lang_bac.svg",
"assets/assets/map/landmark_lang_sen.svg",
"assets/assets/map/landmark_luy_tre.svg",
"assets/assets/map/landmark_thap_rua.svg",
"assets/assets/map/landmark_the_huc.svg",
"assets/assets/map/night/landmark_ao_dai_trang.svg",
"assets/assets/map/night/landmark_bitexco.svg",
"assets/assets/map/night/landmark_cau_doi.svg",
"assets/assets/map/night/landmark_cho_ben_thanh.svg",
"assets/assets/map/night/landmark_con_rua.svg",
"assets/assets/map/night/landmark_dinh_doc_lap.svg",
"assets/assets/map/night/landmark_ganh_hang_rong.svg",
"assets/assets/map/night/landmark_ho_van.svg",
"assets/assets/map/night/landmark_lang_bac.svg",
"assets/assets/map/night/landmark_lang_sen.svg",
"assets/assets/map/night/landmark_luy_tre.svg",
"assets/assets/map/night/landmark_thap_rua.svg",
"assets/assets/map/night/landmark_the_huc.svg",
"assets/assets/map/tet/bac_banh_chung.png",
"assets/assets/map/tet/bac_cay_dao.png",
"assets/assets/map/tet/bac_cay_neu.png",
"assets/assets/map/tet/bac_ong_do.png",
"assets/assets/map/tet/bac_xe_dap_dao.png",
"assets/assets/map/tet/chau_dao.png",
"assets/assets/map/tet/chau_mai.png",
"assets/assets/map/tet/chau_quat.png",
"assets/assets/map/tet/chung_mua_lan.png",
"assets/assets/map/tet/chung_mung_tuoi.png",
"assets/assets/map/tet/nam_banh_tet.png",
"assets/assets/map/tet/nam_cay_mai.png",
"assets/assets/map/tet/nam_dua_hau.png",
"assets/assets/map/tet/nam_duong_hoa.png",
"assets/assets/map/tet/nam_mam_ngu_qua.png",
"assets/assets/mascot/ban_rua_1.png",
"assets/assets/mascot/ban_rua_2.png",
"assets/assets/mascot/ban_rua_3.png",
"assets/assets/mascot/goal_khue_van_cac.svg",
"assets/assets/mascot/lop/ao_dai_tay.png",
"assets/assets/mascot/lop/ao_dai_truoc.png",
"assets/assets/mascot/lop/ao_giap_tay.png",
"assets/assets/mascot/lop/ao_giap_truoc.png",
"assets/assets/mascot/lop/ao_the_tay.png",
"assets/assets/mascot/lop/ao_the_truoc.png",
"assets/assets/mascot/lop/balo_sau.png",
"assets/assets/mascot/lop/balo_truoc.png",
"assets/assets/mascot/lop/bang_quyet_tam_may.png",
"assets/assets/mascot/lop/bang_quyet_tam_truoc.png",
"assets/assets/mascot/lop/but_long_canh.png",
"assets/assets/mascot/lop/but_long_tay.png",
"assets/assets/mascot/lop/but_long_tren.png",
"assets/assets/mascot/lop/co_viet_nam_canh.png",
"assets/assets/mascot/lop/co_viet_nam_tay.png",
"assets/assets/mascot/lop/co_viet_nam_tren.png",
"assets/assets/mascot/lop/guom_than_canh.png",
"assets/assets/mascot/lop/guom_than_tay.png",
"assets/assets/mascot/lop/guom_than_tren.png",
"assets/assets/mascot/lop/khan_xep_may.png",
"assets/assets/mascot/lop/khan_xep_truoc.png",
"assets/assets/mascot/lop/kinh_hoc_ba_truoc.png",
"assets/assets/mascot/lop/kinh_ram_truoc.png",
"assets/assets/mascot/lop/mu_tot_nghiep_may.png",
"assets/assets/mascot/lop/mu_tot_nghiep_truoc.png",
"assets/assets/mascot/lop/mu_trang_nguyen_may.png",
"assets/assets/mascot/lop/mu_trang_nguyen_truoc.png",
"assets/assets/mascot/lop/non_la_may.png",
"assets/assets/mascot/lop/non_la_truoc.png",
"assets/assets/mascot/lop/rig.json",
"assets/assets/mascot/lop/rua_1_rua_con_dau.png",
"assets/assets/mascot/lop/rua_1_rua_con_dau_nham.png",
"assets/assets/mascot/lop/rua_1_rua_con_mai.png",
"assets/assets/mascot/lop/rua_2_rua_vang_dau.png",
"assets/assets/mascot/lop/rua_2_rua_vang_dau_nham.png",
"assets/assets/mascot/lop/rua_2_rua_vang_mai.png",
"assets/assets/mascot/lop/rua_3_trong_dong_dau.png",
"assets/assets/mascot/lop/rua_3_trong_dong_dau_nham.png",
"assets/assets/mascot/lop/rua_3_trong_dong_mai.png",
"assets/assets/mascot/lop/rua_4_doi_bia_dau.png",
"assets/assets/mascot/lop/rua_4_doi_bia_dau_nham.png",
"assets/assets/mascot/lop/rua_4_doi_bia_mai.png",
"assets/assets/mascot/lop/rua_4_doi_bia_sau.png",
"assets/assets/mascot/lop/rua_5_rua_than_dau.png",
"assets/assets/mascot/lop/rua_5_rua_than_dau_nham.png",
"assets/assets/mascot/lop/rua_5_rua_than_long.png",
"assets/assets/mascot/lop/rua_5_rua_than_mai.png",
"assets/assets/mascot/lop/rua_5_rua_than_sau.png",
"assets/assets/mascot/lop/rua_6_bang_vang_dau.png",
"assets/assets/mascot/lop/rua_6_bang_vang_dau_nham.png",
"assets/assets/mascot/lop/rua_6_bang_vang_long.png",
"assets/assets/mascot/lop/rua_6_bang_vang_mai.png",
"assets/assets/mascot/lop/rua_6_bang_vang_sau.png",
"assets/assets/mascot/lop/tay.png",
"assets/assets/mascot/lop/than.png",
"assets/assets/mascot/lop/vong_sen_may.png",
"assets/assets/mascot/lop/vong_sen_truoc.png",
"assets/assets/mascot/rua_1_rua_con.png",
"assets/assets/mascot/rua_2_rua_vang.png",
"assets/assets/mascot/rua_3_trong_dong.png",
"assets/assets/mascot/rua_4_doi_bia.png",
"assets/assets/mascot/rua_5_rua_than.png",
"assets/assets/mascot/rua_6_bang_vang.png",
"assets/assets/mascot/rua_bang_vang_an_mung.png",
"assets/assets/sound/cham.wav",
"assets/assets/sound/chammuctieu.wav",
"assets/assets/sound/chon.wav",
"assets/assets/sound/chuoi.wav",
"assets/assets/sound/chuyende.wav",
"assets/assets/sound/chuyentab.wav",
"assets/assets/sound/combo.wav",
"assets/assets/sound/con5phut.wav",
"assets/assets/sound/dung_0.wav",
"assets/assets/sound/dung_1.wav",
"assets/assets/sound/dung_2.wav",
"assets/assets/sound/dung_3.wav",
"assets/assets/sound/goiy.wav",
"assets/assets/sound/guicovu.wav",
"assets/assets/sound/hetgio.wav",
"assets/assets/sound/lenhang.wav",
"assets/assets/sound/mocchuoi.wav",
"assets/assets/sound/mocchuyende.wav",
"assets/assets/sound/muado.wav",
"assets/assets/sound/muctieu.wav",
"assets/assets/sound/music_baihoc.wav",
"assets/assets/sound/music_bando.wav",
"assets/assets/sound/music_phong.wav",
"assets/assets/sound/nhachoc.wav",
"assets/assets/sound/nhancovu.wav",
"assets/assets/sound/ruong.wav",
"assets/assets/sound/sai.wav",
"assets/assets/sound/suasai.wav",
"assets/assets/sound/tet.wav",
"assets/assets/sound/thegiu.wav",
"assets/assets/sound/thixong.wav",
"assets/assets/sound/tienhoa.wav",
"assets/assets/sound/vaothi.wav",
"assets/assets/sound/vuot.wav",
"assets/assets/sound/xongbai.wav",
"assets/assets/sound/xu.wav",
"assets/assets/sound/xuatsac.wav",
"assets/assets/sound/xuonghang.wav",
"assets/fonts/MaterialIcons-Regular.otf",
"assets/fonts/fallback/Roboto-Regular.ttf",
"assets/lazy_fonts.json",
"assets/packages/cupertino_icons/assets/CupertinoIcons.ttf",
"assets/packages/flutter_local_notifications_web/web/notifications_service_worker.js",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_AMS-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Caligraphic-Bold.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Caligraphic-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Fraktur-Bold.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Fraktur-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Main-Bold.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Main-BoldItalic.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Main-Italic.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Main-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Math-BoldItalic.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Math-Italic.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_SansSerif-Bold.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_SansSerif-Italic.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_SansSerif-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Script-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Size1-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Size2-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Size3-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Size4-Regular.ttf",
"assets/packages/flutter_math_fork/lib/katex_fonts/fonts/KaTeX_Typewriter-Regular.ttf",
"assets/packages/material_ui/shaders/ink_sparkle.frag",
"assets/shaders/ink_sparkle.frag",
"assets/shaders/stretch_effect.frag",
"favicon.png",
"flutter.js",
"flutter_bootstrap.js?v=1797638307",
"icons/Icon-192.png",
"icons/Icon-512.png",
"icons/Icon-maskable-192.png",
"icons/Icon-maskable-512.png",
"index.html",
"main.dart.js?v=1797638307",
"manifest.json",
"sound.js?v=1797638307"
];
const NAV_WAIT_MS = 4000;
const PREFIX = 'trang-rua-';
const CACHE = PREFIX + BUILD;
const READY = BUILD !== '__' + 'BUILD__';
const SCOPE = new URL(self.registration.scope);
const OWN = new Set(READY ? SHELL.map((p) => new URL(p, SCOPE).pathname) : []);

function ours(url) {
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return false;
  const path = url.pathname.slice(SCOPE.pathname.length);
  return OWN.has(url.pathname) || path.startsWith('assets/') || path.startsWith('canvaskit/');
}

self.addEventListener('install', (event) => {
  if (!READY) return;
  event.waitUntil(
    caches
      .open(CACHE)
      // no-cache: asks the server whether the copy the browser holds is still this build's (a 304 costs nothing).
      .then((cache) => cache.addAll(SHELL.map((path) => new Request(path, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Every other cache goes, not only this prefix's: the app keeps nothing else in the Cache API, and the caches of
      // the builds from before the code name went (B-321) carry another prefix.
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), ms));
}

async function openApp(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await Promise.race([fetch(request), timeout(NAV_WAIT_MS)]);
    if (fresh.ok) return fresh;
    throw new Error('status ' + fresh.status);
  } catch (e) {
    const kept = (await cache.match('index.html')) || (await cache.match('./'));
    if (kept) return kept;
    throw e;
  }
}

async function file(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const fresh = await fetch(request);
  // Only whole answers from this site: a 206 (a part of a file) or an error page is not kept.
  if (fresh.status === 200 && fresh.type === 'basic') cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener('fetch', (event) => {
  if (!READY) return;
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    const path = url.pathname.slice(SCOPE.pathname.length);
    if (url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname) && (path === '' || path === 'index.html')) {
      event.respondWith(openApp(request));
    }
    return;
  }
  if (ours(url)) event.respondWith(file(request));
});

self.addEventListener('message', (event) => {
  const urls = READY && event.data && Array.isArray(event.data.kept) ? event.data.kept : [];
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        urls
          .map((u) => new URL(u, SCOPE))
          .filter((u) => ours(u) && !u.pathname.endsWith('.symbols'))
          .map(async (u) => {
            if (await cache.match(u.href)) return;
            const r = await fetch(u.href);
            if (r.status === 200) await cache.put(u.href, r);
          }),
      ).catch(() => {}),
    ),
  );
});
