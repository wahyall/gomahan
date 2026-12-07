# Gomahan — Furniture Polyfork (stylized high-poly PBR)

Semua barang dan furniture Gomahan diganti dari builder prosedural lama
menjadi asset Polyfork yang di-upgrade sendiri menjadi stylized high-poly
PBR. Perintah Wahyu 2026-12-07. Spec: `~/workspace/gomahan-polyfork/POLYFORK_FURNITURE_SPEC.md`.

## Aturan keras

- **Jangan pernah rescale asset Polyfork.** `group.scale` selalu 1 di
  semua file baru (cek: `grep -rn "\.scale" src/lib/scene/polyfork*.ts`
  harus kosong). Ukuran adalah meter nyata dari knob rebuild
  (`createAsset` + knob), bukan dari scale.
- `catalogId` 15 item lama TIDAK berubah. Builder HVAC
  (`buildHvacMesh`) dan lampu (`buildLightFixtureMesh`) dipertahankan
  apa adanya — itu sistem, bukan furniture.
- Warna: `item.colorHex` → knob warna utama asset, `item.accentHex` →
  knob warna aksen (lihat `mainKnobs`/`accentKnobs` di
  `src/lib/scene/polyforkAssets.ts`). Swatch katalog tetap bekerja.
- Deterministik: semua knob tetap (fixed); `lived_in` dibiarkan pada
  default tiap asset (0.35 untuk sebagian besar part kit, 0 untuk
  beberapa asset yang memang mendefinisikannya begitu). Tanpa
  `Math.random()` di builder.

## Arsitektur

| File | Peran |
|---|---|
| `src/lib/scene/polyfork/*.mjs` (32 file) | Asset Polyfork vendored (free, no key). Satu mesh, satu material `vertexColors`, zona dibedakan lewat atribut warna vertex. |
| `src/lib/scene/polyforkHd.ts` | HD engine: weld (`mergeVertices`, normal dihapus dulu) → Loop subdivision interpolating level 1 (level 2 + relax interior untuk zona lunak: bantal sofa, duvet/bantal ranjang, daun tanaman, pile karpet) → zona PBR per warna/knob (kayu = map kayu prosedural, kain = sheen + weave normal/roughness, keramik = clearcoat 0.95, logam/brass = metalness 1.0, kaca = physical glass ior 1.52, cat mobil = clearcoat) → baked vertex AO (crease AO dari sebaran normal) → cache + clone, LOD 0 / 9.5 m / 19 m. Pola diadaptasi dari Sky Islands `applySkyHd` (fox-hd), bukan copy mentah. |
| `src/lib/scene/polyforkAssets.ts` | Registry: impor statis `createAsset` tiap `.mjs`, knob tetap per catalogId, komposisi multi-part, pemetaan knob warna, ukuran nyata terukur. Template HD/base/low di-cache per (catalogId + warna) lalu di-clone (berbagi geometri/material). |
| `src/lib/scene/propsBuilder.ts` | `buildFurnitureMesh` → delegasi ke registry + HD engine. Semua case builder prosedural lama dihapus; fallback bila asset gagal = placeholder box bertanda + `console.warn` (bukan builder lama). |
| `src/lib/model/catalog.ts` | `defaultSize` 15 item lama = ukuran nyata Polyfork; + 12 item baru; field baru `polyforkAssetId` + `polyforkKnobs` di semua 27 item. |
| `src/lib/model/defaultProject.ts` | `size` semua penempatan furniture = ukuran baru; posisi digeser hanya bila perlu (lihat "Penempatan" di bawah). Tidak ada penempatan item baru — item baru cukup ada di katalog. |
| `src/types/polyfork-mjs.d.ts` | Deklarasi `declare module "*.mjs"` (`createAsset`). |
| `src/tests/polyforkFurniture.test.ts` | Test registry + build + bbox + tris (vitest; file ditaruh di `src/tests/` karena `vitest.config.ts` hanya include `src/tests/**`). |

### Cara kerja zona PBR

Asset Polyfork adalah satu mesh dengan satu material dan warna vertex
per zona. Engine memecah segitiga per warna exact, lalu mencocokkan
warna itu dengan warna knob yang diteruskan ke `createAsset` (toleransi
0.02 linear) → peran zona dari `zoneRoles` registry. Warna yang tidak
cocok knob apa pun (mis. gradasi panel kayu pada bath) diklasifikasi
dengan heuristik HSL (cokelat = kayu, hijau = daun, nyaris-putih =
keramik, nyaris-hitam = karet/logam, dsb.). Zona `detail` (buku, lampu
indikator, headlight/taillight, dsb.) dipertahankan sebagai mesh
sendiri supaya warnanya tidak tercampur. UV dibuat per-face
(box-projection dari normal dominan, skala 2/m) karena geometri
Polyfork tidak membawa UV.

### LOD

- LOD0 (< 9.5 m): HD (subdivisi + PBR + AO).
- LOD1 (< 19 m): geometri base Polyfork, material PBR yang sama, tanpa
  subdivisi.
- LOD2 (>= 19 m): satu box per bounding box part, warna zona dominan.

## Tabel pemetaan — 15 penggantian (catalogId tetap)

Ukuran = bbox terukur komposisi (meter). Tris = base Polyfork →
HD (diukur `measurePolyforkFurniture`, warna default katalog).

| catalogId | Polyfork asset | Knob | Ukuran {x,y,z} | Tris base → HD |
|---|---|---|---|---|
| sofa_l | sofa-9c0e7e | seats=2, chaise=true, colorway oat-wool | 2.00, 0.96, 1.75 | 528 → 3744 |
| sofa_2 | sofa-9c0e7e | seats=2, chaise=false, colorway oat-wool | 2.00, 0.96, 1.00 | 480 → 3552 |
| coffee_table | coffee-table-acc698 | length=1.2, legStyle=hairpin | 1.20, 0.40, 0.60 | 416 → 1664 |
| tv_console | low-media-unit-645e61 width=2 + flat-screen-television-97b1f3 width=1.1 mount=plate (TV di atas media unit, y=0.45) | — | 2.00, 1.27, 0.50 | 624 → 2496 |
| dining_table | dining-table-7af83a seats=5 + 4× dining-chair-530532 mengelilingi meja | — | 1.50, 0.86, 1.80 | 2348 → 9392 |
| kitchen_l | base-cabinet-run-71d050 width=2 bay=doors + width=1 bay=sink (return) + kitchen-sink-7ea438 layout=single-drainer (y=0.59, bibir bak rata counter 0.85) + hob-01fe88 zones=2 burners=gas + extractor-hood-04a9b8 width=0.6 canopy=chimney (digeser maju z=−0.12, lihat deviasi) + wall-cabinet-run-cc0425 width=2 (lihat deviasi) | — | 2.00, 2.60, 1.50 | 1822 → 7288 |
| fridge | fridge-freezer-fb9b5a | colorway=brushed-steel, front=freestanding, swing=shut | 0.60, 1.90, 0.65 | 344 → 1376 |
| bed_queen | bed-6e10e8 | size=double | 1.50, 1.05, 2.25 | 550 → 5608 |
| bed_single | bed-6e10e8 | size=single | 1.00, 1.05, 2.25 | 430 → 4168 |
| wardrobe | wardrobe-f3b2f2 | bays=2, front=closed | 1.00, 2.10, 0.60 | 364 → 1456 |
| desk | office-desk-021eb3 width=1.4 + office-chair-7c9874 (kursi di depan meja, menghadap meja) | — | 1.40, 0.87, 1.30 | 916 → 3664 |
| kloset_set | toilet-2edbd9 + vanity-basin-unit-3becd9 width=0.75 (berdampingan) | — | 1.15, 1.03, 0.70 | 934 → 3736 |
| car_city | compact-hatchback-386417 | doors=5-door, colorway=grey | 1.97, 1.60, 4.00 | 1876 → 7504 |
| motorbike | delivery-moped-1aa2ce | cargo=frame, colorway=cream-white, wheelbase=1.2 | 0.66, 1.25, 1.80 | 1644 → 6576 |
| tropical_plant | floor-houseplant-8fad17 | species=fig | 0.81, 1.50, 0.73 | 584 → 6440 |

## Tabel tambahan — 12 item baru

| catalogId | Nama | Kategori | Polyfork asset + knob | Ukuran | Tris base → HD |
|---|---|---|---|---|---|
| armchair | Kursi Lengan Santai | seating | lounge-armchair-5a72ca, backLine=tub | 0.75, 0.79, 0.75 | 460 → 3424 |
| dining_chair | Kursi Makan | seating | dining-chair-530532, back=padded | 0.45, 0.86, 0.45 | 530 → 2120 |
| side_table | Meja Samping | table | side-table-2ea5c0, base=tripod, shape=round | 0.49, 0.51, 0.49 | 402 → 1608 |
| bookcase | Rak Buku Alcove | storage | alcove-bookcase-83894d, shelves=5 | 1.00, 2.20, 0.67 | 520 → 2080 |
| sideboard | Sideboard Ruang Makan | storage | sideboard-dd343b, bays=3 | 1.50, 0.85, 0.50 | 366 → 1448 |
| bedside_table | Nakas / Meja Samping Ranjang | storage | bedside-table-3f2b80, bay=drawer | 0.50, 0.55, 0.45 | 302 → 1208 |
| chest_drawers | Lemari Laci / Chest | storage | chest-of-drawers-cbe3e7, drawers=3, width=1 | 1.00, 0.85, 0.61 | 392 → 1568 |
| floor_lamp | Lampu Lantai Arc | decor | arc-floor-lamp-fa0b5f, stem=arc, height=1.7 | 0.90, 1.70, 0.48 | 562 → 2248 |
| area_rug | Karpet Area | decor | area-rug-5c56e2, size=small, pattern=geometric | 2.00, 0.12, 1.50 | 392 → 3488 |
| bath_tub | Bak Mandi / Bathtub | sanitary | bath-fad968, length=1.75, install=built-in | 1.75, 0.67, 0.75 | 674 → 2696 |
| bar_stool | Kursi Bar / Stool Dapur | seating | bar-stool-878f03, back=low, seatHeight=0.65 | 0.45, 0.80, 0.41 | 470 → 1880 |
| kitchen_island | Kitchen Island | kitchen | kitchen-island-47f4c8, length=2 | 2.00, 0.90, 1.00 | 486 → 1944 |

## Komposisi multi-part (posisi lokal, item berpusat di origin)

- **tv_console**: media unit di (0,0,0); TV di (0, 0.45, 0) — duduk di
  atas media unit (tinggi media 0.45, tinggi TV 0.823 → total 1.27).
- **dining_table**: meja di (0,0,0); 4 kursi di (±0.375, 0, ±0.677);
  kursi sisi +Z menghadap −Z (`rotationY=π`), sisi −Z menghadap +Z.
  Posisi kursi 0.677 m memberi dalam total tepat 1.80 m (kursi 0.446 m).
- **desk**: meja di (0,0,0); kursi di (0, 0, 0.64), `rotationY=π`
  (menghadap meja) — dalam total tepat 1.30 m. Kursi masuk 2 cm ke
  bawah tepi depan meja (bbox), tapi pemindaian segitiga penuh
  membuktikan 0 pasangan segitiga meja–kursi bersentuhan: tidak ada
  clipping, kursi hanya terselip di bawah desktop seperti biasa.
- **kloset_set**: toilet di (−0.375, 0, 0); vanity di (0.20, 0, −0.10)
  (punggung sejajar di z=−0.35).
- **kitchen_l** (frame lokal: run utama sepanjang X, punggung di
  z=−0.75; return di sisi kiri/−X):
  - run utama `width=2` di (0, 0, −0.45), tinggi counter 0.85;
  - return `width=1 bay=sink` di (−0.70, 0, 0.25), `rotationY=π/2`
    (depan menghadap +X), tinggi 0.64;
  - sink di (−0.70, 0.59, 0.25), `rotationY=π/2` — bak Belfast
    0.26 m, bibir bak rata dengan counter 0.85;
  - hob di (0.50, 0, −0.45) — origin_y asset 0.845, duduk di counter
    (puncak 0.955);
  - hood di (0.50, 0, −0.12) — origin_y asset 1.6, puncak 2.6.
    Hood digeser maju dari z=−0.45 (posisi di atas kompor) supaya
    punggungnya (z=−0.395) berjarak 5 mm dari muka wall cabinet
    (z=−0.40): nol tumpang tindih bbox 3D (dibuktikan test).
    Konsekuensi terukur: punggung hood 0.35 m dari dinding, dan hood
    menutup kompor penuh di sumbu x tapi hanya ~40% di sumbu z
    (burner depan). Jarak capture band ke puncak kompor tetap 0.645 m
    (wajar 0.55–0.75 m) karena y hood tidak diubah;
  - wall cabinet `width=2` di (0, 0, −0.575) — origin_y asset 1.5–2.2,
    bentang x −1.0–1.0 (penuh 2.0 m), punggung rata dengan punggung
    run utama (z=−0.75).
  - Semua part terverifikasi tidak tumpang tindih (cek bbox per part)
    KECUALI pasangan yang memang dirancang menempel: hob masuk ke
    counter, bak sink masuk ke bay sink, dan sambungan sudut L
    (run utama × return). Pasangan yang wajib lepas — hood × wall
    cabinet, hood × hob, wall cabinet × semua part bawah — dibuktikan
    lepas oleh test `kitchen_l` di `src/tests/polyforkFurniture.test.ts`.

## Penempatan di defaultProject (yang digeser)

- `f1-meja-tamu` (coffee_table): x 1.50 → 1.48, supaya tepi timur
  meja (1.78) sama seperti layout lama dan jalur geser walker di
  partisi x=2.25 tetap lolos (test walkMode).
- `f1-sofa-tamu` (sofa_2): x 0.72 → 0.65, supaya muka sofa (1.15)
  tidak menabrak meja kopi yang membesar.
- `f1-bed1`: x 3.82 → 3.78 (celah ke dinding timur).
- `f2-desk-santai` (desk): x 4.45 → 4.28 — footprint baru 1.30 m
  (meja + kursi) kalau tidak digeser menembus dinding timur (x=5.0).
- `f2-desk2`: (3.15, 4.55) → (3.25, 4.70) — meja + kursi tidak muat
  di posisi lama (menabrak dinding utara z=4.0 dan ranjang).
- `f2-bed2`: (3.82, 5.70) → (3.75, 6.00) — memberi celah 0.14 m dari
  kursi f2-desk2.
- `f2-plant-balkon`: (0.45, 3.45, rotY 0.6) → (1.60, 3.50, rotY 0) —
  tanaman baru (0.82 m) di posisi lama menghalangi jalur pintu balkon
  x=0.90 (test walkMode); kini di sisi timur balkon.
- Sisanya hanya update `size` ke ukuran baru; posisi tidak berubah.
- Koreksi ukuran 2026-12-07 (hanya `size`, posisi tidak berubah):
  `f1-makan` (dining_table) dalam 1.79 → 1.80; `f2-desk-santai` dan
  `f2-desk2` (desk) dalam 1.32 → 1.30; ketiga tanaman
  (`f1-plant1`, `f1-plant2`, `f2-plant-balkon`) 0.82 × 1.50 × 0.75 →
  0.81 × 1.50 × 0.73. Semua penempatan tetap lolos test walkMode.

## Deviasi dari spec — koreksi ukuran 2026-12-07

Semua 27 item diukur ulang (Node + three, bbox HD presisi penuh) dan
dibandingkan dengan tabel spec pada toleransi ±0.01 m. Yang menyimpang
diperbaiki lewat knob rebuild / posisi part — tidak ada satu pun yang
di-rescale. Hasil akhir: **nol deviasi** (deviasi terburuk 0.005 m,
di bawah toleransi test ±0.02 m).

1. **kitchen_l tinggi 2.60, bukan 2.10 (angka spec dikoreksi —
   2.10 terbukti mustahil).** Hood diukur untuk SEMUA 9 kombinasi
   canopy (chimney/box/shelf) × width (0.6/0.9/1.2): semuanya
   membentang y=1.600–2.600 — tidak ada varian yang puncaknya ≤2.10.
   Wall cabinet sendiri sudah mencapai y=2.20. Menurunkan hood
   sampai puncak 2.10 akan menaruh capture band di y=1.10, hanya
   0.145 m di atas puncak kompor (0.955) — jauh di bawah jarak wajar
   0.55–0.75 m — jadi tidak dilakukan. Tinggi 2.60 adalah tinggi
   desain kit (cerobong sampai ke plafon); spec/katalog/docs
   dikoreksi ke 2.60.
2. **Wall cabinet dapur width=2 (diperbaiki, dulu 1.2).** Knob
   `width=1.2` ternyata dibulatkan ke bawah menjadi 1 bay (1.0 m)
   oleh asset — jadi run lama sebenarnya hanya 1.0 m. Sekarang
   `width=2` penuh (x −1.0–1.0), dan hood digeser maju ke z=−0.12
   supaya punggungnya berjarak 5 mm dari muka kabinet: nol tumpang
   tindih bbox 3D, dibuktikan test. Konsekuensi: hood 0.35 m dari
   dinding dan hanya menutup ~40% kedalaman kompor (lihat komposisi
   di atas).
3. **motorbike tinggi 1.25, bukan 1.33 (angka spec dikoreksi).**
   Diukur semua varian: cargo=frame/crate (windscreen on/off,
   wheelbase 1.05–1.35) semuanya 1.254–1.270; tepat 1.330 HANYA
   dengan cargo=food-box. Food-box tidak dipakai — identitas item
   adalah skutik harian polos, bukan motor delivery — jadi tinggi
   1.25 dipertahankan dan spec dikoreksi.
4. **floor_lamp lebar 0.90, bukan 0.48 (angka spec dikoreksi);
   tinggi 1.70 (diperbaiki lewat knob).** `stem=arc` terukur 0.904
   lebar pada reach default 0.43 — bahkan pada reach minimum 0.35
   masih 0.817. Lebar 0.48 hanya berlaku untuk `stem=straight`
   (terukur 0.483). Stem tetap arc sesuai spec; tinggi diperbaiki
   dari 1.73 ke 1.70 lewat knob rebuild `height=1.7`.
5. **dining_table dalam 1.80 (diperbaiki, dulu 1.79)** — kursi
   digeser ke z=±0.677 (dari ±0.673), dalam total tepat 1.800 m.
   **desk dalam 1.30 (diperbaiki, dulu 1.32)** — kursi digeser ke
   z=0.64 (dari 0.66), dalam total 1.300 m; pemindaian segitiga
   penuh membuktikan 0 pasangan segitiga meja–kursi bersentuhan.
6. **Deviasi tersembunyi yang ikut ditemukan:**
   **tropical_plant 0.81 × 1.50 × 0.73** (dulu dicatat 0.82 × 1.50
   × 0.75; terukur HD 0.807 × 1.498 × 0.732 — asset ini tidak punya
   knob ukuran, jadi spec/katalog mengikuti hasil ukur) dan
   **chest_drawers dalam 0.61** (spec lama 0.60, terukur 0.605 —
   katalog sudah 0.61, spec dikoreksi).
7. **Test di `src/tests/polyforkFurniture.test.ts`**, bukan
   `src/lib/scene/__tests__/…` seperti saran spec — karena
   `vitest.config.ts` hanya meng-include `src/tests/**`.
8. **`lived_in` tidak di-override ke 0.35 secara membabi-buta** —
   dibiarkan pada default tiap asset (0.35 untuk sebagian besar part
   kit; 0 untuk asset yang memang mendefinisikannya, mis. tanaman dan
   meja makan), supaya ukuran terukur tetap berlaku.

## Kredit per asset

Semua asset oleh Polyfork — `<Title> by Polyfork
(https://polyfork.dev/asset/<id>)`:

- Sofa by Polyfork (https://polyfork.dev/asset/sofa-9c0e7e)
- Coffee Table by Polyfork (https://polyfork.dev/asset/coffee-table-acc698)
- Low Media Unit by Polyfork (https://polyfork.dev/asset/low-media-unit-645e61)
- Flat Screen Television by Polyfork (https://polyfork.dev/asset/flat-screen-television-97b1f3)
- Dining Table by Polyfork (https://polyfork.dev/asset/dining-table-7af83a)
- Dining Chair by Polyfork (https://polyfork.dev/asset/dining-chair-530532)
- Base Cabinet Run by Polyfork (https://polyfork.dev/asset/base-cabinet-run-71d050)
- Kitchen Sink by Polyfork (https://polyfork.dev/asset/kitchen-sink-7ea438)
- Hob by Polyfork (https://polyfork.dev/asset/hob-01fe88)
- Extractor Hood by Polyfork (https://polyfork.dev/asset/extractor-hood-04a9b8)
- Wall Cabinet Run by Polyfork (https://polyfork.dev/asset/wall-cabinet-run-cc0425)
- Fridge Freezer by Polyfork (https://polyfork.dev/asset/fridge-freezer-fb9b5a)
- Bed by Polyfork (https://polyfork.dev/asset/bed-6e10e8)
- Wardrobe by Polyfork (https://polyfork.dev/asset/wardrobe-f3b2f2)
- Office Desk by Polyfork (https://polyfork.dev/asset/office-desk-021eb3)
- Office Chair by Polyfork (https://polyfork.dev/asset/office-chair-7c9874)
- Toilet by Polyfork (https://polyfork.dev/asset/toilet-2edbd9)
- Vanity Basin Unit by Polyfork (https://polyfork.dev/asset/vanity-basin-unit-3becd9)
- Compact Hatchback by Polyfork (https://polyfork.dev/asset/compact-hatchback-386417)
- Delivery Moped by Polyfork (https://polyfork.dev/asset/delivery-moped-1aa2ce)
- Floor Houseplant by Polyfork (https://polyfork.dev/asset/floor-houseplant-8fad17)
- Lounge Armchair by Polyfork (https://polyfork.dev/asset/lounge-armchair-5a72ca)
- Side Table by Polyfork (https://polyfork.dev/asset/side-table-2ea5c0)
- Alcove Bookcase by Polyfork (https://polyfork.dev/asset/alcove-bookcase-83894d)
- Sideboard by Polyfork (https://polyfork.dev/asset/sideboard-dd343b)
- Bedside Table by Polyfork (https://polyfork.dev/asset/bedside-table-3f2b80)
- Chest of Drawers by Polyfork (https://polyfork.dev/asset/chest-of-drawers-cbe3e7)
- Arc Floor Lamp by Polyfork (https://polyfork.dev/asset/arc-floor-lamp-fa0b5f)
- Area Rug by Polyfork (https://polyfork.dev/asset/area-rug-5c56e2)
- Bath by Polyfork (https://polyfork.dev/asset/bath-fad968)
- Bar Stool by Polyfork (https://polyfork.dev/asset/bar-stool-878f03)
- Kitchen Island by Polyfork (https://polyfork.dev/asset/kitchen-island-47f4c8)

## Lisensi — PENTING

File `.mjs` di `src/lib/scene/polyfork/` berlisensi **Polyfork licence
only** — BUKAN CC BY 4.0 (hanya file mesh GLB/FBX/OBJ Polyfork yang
CC BY). File-file ini di-vendor ke repo atas perintah Wahyu demi
modifiability, dan file mentah `.mjs` AKAN ada di zip hasil. Dilarang
menjual kembali / mendistribusikan ulang file `.mjs` itu sebagai
asset, atau memakainya untuk membangun / melatih generator asset
komersial. **Kalau pekerjaan ini dikirim / di-publish secara publik,
tanya Polyfork dulu.** Edisi HD berbayar (Pro) TIDAK dibeli dan TIDAK
dipakai — HD di sini dibuat sendiri oleh `polyforkHd.ts`.

## Cara menambah asset baru

1. Unduh `.mjs` (free) ke `src/lib/scene/polyfork/<id>.mjs` dan
   params JSON-nya ke `~/workspace/gomahan-polyfork/work/polyfork-src/`.
   Verifikasi file berisi `createAsset` dan mengimpor `three`.
2. Ukur dulu dengan Node (bukan tebak): `createAsset(knobs)` →
   `Box3` (ukuran, `origin_y`, arah hadap lewat bbox per zona warna).
   Jangan pernah rescale — kalau tidak muat, pilih knob/asset lain.
3. Tambah impor + definisi part di `src/lib/scene/polyforkAssets.ts`:
   knob tetap, `colorKnobs` (hex default tiap knob warna),
   `zoneRoles` (peran PBR tiap knob warna), `mainKnobs`/`accentKnobs`,
   `softKnobs` bila ada zona lunak. Ukuran di registry = bbox terukur.
4. Tambah entri katalog di `src/lib/model/catalog.ts`
   (`defaultSize` = ukuran terukur, `polyforkAssetId`,
   `polyforkKnobs`), dan penempatan di `defaultProject.ts` bila perlu
   (cek poligon ruangan + collider walkMode).
5. Jalankan `npm run typecheck && npm test && npm run build`, dan
   pastikan test bbox/tris untuk item baru lolos; tambah baris ke
   tabel di dokumen ini + kredit di atas.

## Verifikasi

- `npm run typecheck` — lolos.
- `npm test` (vitest run) — 122/122 lolos (9 file), termasuk 60 test
  Polyfork: registry 27/27, bbox tiap item ±0.02 m dari
  `defaultSize`, tris HD > tris base tiap item, tidak ada rescale,
  plus test interseksi 3D kitchen (hood × wall cabinet 2.0 m lepas,
  jarak capture band ke kompor 0.645 m).
- `npm run build` (next build) — lolos.
- Catatan: test berjalan di jsdom tanpa konteks canvas 2d, jadi map
  prosedural HD jatuh ke fallback warna polos di test. Tampilan PBR
  akhir (grain kayu, weave kain, clearcoat) HANYA terverifikasi di
  browser — cek dengan `npm run dev`, buka Build mode, lihat tiap
  item dari dekat. WalkMode test (collider) lolos — penempatan
  default tidak menabrak jalur jalan.
