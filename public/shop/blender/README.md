# Standar Global Produk Kosmetik Shop (Blender) — Anticeil Chat

Dokumen ini adalah standar wajib untuk seluruh aset kosmetik 3D Blender di `public/shop/blender/` (`PNG` statis + `APNG` + `WebP` animasi).

## 1. Standar Durasi & Pola Pemutaran (Discord Standard)

| Kategori | Durasi Siklus | `loop` APNG/WebP | Pola Pemutaran Runtime |
| --- | --- | --- | --- |
| **Avatar Decoration** (`avatar_decoration`) | **2 – 5 detik** (`52f @ 50ms` = `2,60s`, `20 fps`) | `0` (loop terus) | Looping terus-menerus saat profil dibuka atau saat avatar di-hover di daftar anggota/chat (`loop` / `on-active`). |
| **Profile Effect** (`profile_effect`) | **± 3 – 6 detik** (`64f @ 50ms` = `3,20s`, `20 fps`) | `1` (sekali putar) | Sekali putar saat profil dibuka (`always-once`), fade in & fade out, lalu berhenti bersih tanpa jejak. |
| **Nameplate** (`nameplate`) | **2 – 4 detik** (`52f @ 50ms` = `2,60s`, `20 fps`) | `0` (loop terus) | Looping halus saat kursor diarahkan (*hover*) ke nama pengguna di daftar anggota, DM, atau kartu toko (`on-active`). |
| **Profile Frame** (`profile_frame`) | **3 – 6 detik** (`64f @ 50ms` = `3,20s`, `20 fps`) | `0` (loop terus) | Looping ambien di sekeliling kartu profil selama kartu profil/preview terbuka (`loop`), dan `on-active` di grid toko. |
| **Bundle** (`bundle`) | **2 – 5 detik** (`52f @ 50ms` = `2,60s`, `20 fps`) | `0` (loop terus) | Preview bundle wajib memakai komponen reusable (`ShopBundlePreviewCard` / `SHOP_BUNDLE_CHILDREN`), bukan layout hardcode baru. |

## 2. Aturan Desain & Kualitas 3D per Kategori

1. **Tebal & Kontras di Light/Dark Mode**
   - Gunakan mesh 3D tebal dengan `DarkRim` outline (`SOLIDIFY`, offset `1.0`, flipped normals) dan aksen `emission` secukupnya agar terbaca jelas di tema terang maupun gelap (kecuali pelat datar nameplate yang memang tanpa border).
2. **Avatar Decoration (`320x320`, ortho `5.6`)**
   - Posisi bebas: atas, samping, bawah, maupun di dalam lingkaran avatar. Menutupi sebagian avatar **diperbolehkan** (mis. masker, kacamata, topi, selendang) selama masih wajar dan avatar tetap dikenali; jangan sampai menutup seluruh wajah atau berlebihan. Variasikan penempatan agar tidak semua dekorasi menumpuk di puncak.
   - Komponen yang berpasangan (telinga, kumis, tanduk, pedang) wajib simetris dan mengarah alami (mis. kumis melebar keluar dari pipi).
3. **Profile Frame (`300x420`, ortho `8.4`)**
   - Dianjurkan memiliki ornamen menonjol (*protruding*) di luar tepi bingkai tanpa ter-crop; pastikan ornamen atas tidak turun menutupi display name di dalam kartu, dan perhatikan kedalaman sumbu `Y` (*layering*) agar pedang/aksen berada di depan rail bingkai namun di belakang emblem utama.
   - **Wajib tidak mengganggu visibilitas konten**: area di dalam rail bingkai harus transparan. Dilarang menaruh isian, pita, air, kabut, atau ornamen statis di atas banner, display name, badge, tombol, dan body kartu; ornamen hanya boleh di rail dan tepi luar kartu.
   - Efek atmosferik (riak air, percikan, partikel melintas, kilau) adalah milik **Profile Effect**, bukan frame. Frame hanya artwork diam yang menetap di tepi.
   - Ring bingkai digambar di **luar** tepi kartu: tepi dalam ring tepat di border kartu (25px dari 300, 35px dari 420) dan seluruh tebal ring keluar dari kartu, karena overlay dirender 120% dari kartu dan Pillow menggambar outline ke arah dalam. Jangan pernah menggambar ring di dalam body kartu; ornamen boleh menonjol lebih jauh keluar. Frame dirender di atas konten (`z-40`) supaya ornamen tidak tertutup avatar atau dekorasinya.
   - **Tidak boleh menghalangi tombol**: seluruh tombol dan area interaktif (tutup, edit, share, settings, aksi footer/CTA) wajib terlihat penuh. Meskipun frame berada di atas konten, ornamen tidak boleh menutupi area tombol; `pointer-events-none` wajib dipertahankan.
4. **Nameplate (`480x96`, ortho `10.0`)**
   - **Wajib tanpa border (`borderless`)**: gunakan `add_borderless_plate(..., outline=0.0)` dan jangan memberi outline/bingkai luar pada pelat.
   - Letakkan ilustrasi di sisi kanan (`x ≈ 3.0..4.5`) dengan ukuran proporsional agar teks display name di kiri/tengah tetap terbaca jelas dan center vertikal.
5. **Profile Effect (`300x420`, ortho `8.4`) — Wajib Zero-Trace**
   - Frame pertama (`frame 0`) dan frame terakhir (`frame -1`) **wajib 100% transparan** (`(0, 0, 0, 0)`).
   - Terapkan fade-in & fade-out alpha halus (mis. `sin(pi * t)^0.75`) dan hindari bentuk besar statis yang menetap di area tombol/teks profil.

## 3. Aturan Export APNG / WebP (Wajib Anti-Korup / Anti-Hilang Bagian Statis)

- **DILARANG keras memakai `disposal=2` saat export APNG dengan Pillow!** `disposal=2` membuat Pillow melakukan *delta-crop* pada frame animasi dan menghapus background/bagian statis (misalnya pelat nameplate atau bingkai), sehingga hanya bagian yang bergerak yang tampil.
- **WAJIB gunakan `disposal=0, blend=0`** saat menyimpan APNG (`save_all=True, disposal=0, blend=0`) agar setiap frame selalu utuh 100% kanvas dan tidak meninggalkan jejak transparan.
- **Wajib cek integritas bbox** setelah export: pastikan `frame[mid].getbbox()` pada aset non-effect tidak menyusut menjadi potongan kecil dibanding `frame[0].getbbox()`.

## 4. Registrasi & Cache-Busting (Wajib Lengkap)

Setiap produk/bundle baru atau perubahan aset wajib memperbarui:
1. File `.png`, `.apng`, `.webp` di `public/shop/blender/`.
2. `BLENDER_COSMETIC_MEDIA` & `FRAME_OPTIONS`/`EFFECT_OPTIONS`/`AVATAR_DECORATION_OPTIONS`/map style di `src/shared/contracts/profile/profile-constants.ts`.
3. `SHOP_BUNDLE_CHILDREN` di `src/shared/contracts/shop/shop-constants.ts` (untuk bundle).
4. `@builtin_ids` & `@bundle_children` di `server_elixir/lib/anticeil/features/billing/data/shop.ex`.
5. `@builtin_shop_descriptions` di `server_elixir/lib/anticeil/features/community/domain/shop/catalog_data.ex`.
6. **Selalu naikkan versi cache-buster** `COSMETIC_ASSET_VERSION` (`profile-constants.ts`) dan `@cosmetic_asset_version` (`shop.ex`) secara identik — `CatalogData.seed_key/0` otomatis mengikuti `@cosmetic_asset_version` sehingga Postgres KV langsung ter-reseed tanpa URL basi.
