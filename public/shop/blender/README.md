# Aturan Export Effect Profil (Blender)

Berlaku untuk **profile effect** saja (overlay satu kartu profil: Prism Veil,
Autumn Drift, Firefly Hollow, Cyber Glitch, Meteor Shower). Frame, nameplate,
dan dekorasi avatar **tidak** kena aturan ini — artwork diam permanen memang
disengaja untuk mereka.

## Aturan wajib

1. **Transient saja, tidak ada yang permanen.** Animasi effect diputar sekali
   lalu hilang total. Frame **terakhir wajib transparan penuh**.
2. **Tidak ada bentuk diam yang menempel di area UI.** Elemen effect hanya
   partikel kecil yang bergerak masuk–keluar frame (daun, kelopak, kunang,
   sparkle). Dilarang blob/bentuk besar yang berhenti dan diam di tepi atau
   tengah kartu — itu menutupi tombol (Pesan, link) dan teks bio.
3. **Area sensitif harus bersih:** tengah kartu dan sepertiga bawah (tempat
   tombol aksi) tidak boleh tertutup elemen effect yang besar/terang.
   Jaga opacity elemen rendah (≤ ±60%) dan ukuran kecil relatif kartu.
4. **Durasi 1,5–2,5 detik, fade in + fade out.** Animasikan alpha material,
   scale, atau gerakkan elemen keluar frame di akhir. Tidak boleh ada
   "residu" visible setelah animasi selesai, di frame mana pun.
5. **Export PNG statis effect = frame kosong/transparan.** Runtime tidak
   memakai PNG sebagai resting state untuk effect; kalau PNG terpaksa
   terisi, beri catatan di deskripsi PR.
6. **Jangan jadikan gradient/tint full-card sebagai bagian permanen effect.**
   Wash permanen di atas kartu mengganggu keterbacaan UI.

## Kontrak runtime

`ProfileEffectOverlay` mode `always-once`: animasi main sekali →
fade out 700ms → unmount. Tidak ada layer yang tersisa di kartu.
Pengguna dengan `prefers-reduced-motion` tidak melihat effect sama sekali.

## Tes sebelum commit

Buka profil selama 10 detik: setelah animasi selesai kartu harus bersih
seperti tanpa effect. Scrub frame pertama–terakhir APNG/WebP: tidak boleh
ada frame dengan bentuk diam besar di area tombol/teks.

## Konteks

Aset lama (`golden_petals_fx`, `starlight_curtain`, `jade_fireflies_fx`)
masih memuat bentuk diam di frame mereka; runtime di atas menyembunyikannya
setelah sekali putar. Saat re-export, kosongkan frame terakhirnya.
