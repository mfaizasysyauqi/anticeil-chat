# Studio Unit Economics

Status: kerangka awal. Angka biaya adalah **asumsi** sampai ditagih dengan data provider nyata.

## Prinsip

Harga Dew per menit tidak ditentukan perasaan, tapi dari biaya compute:

```
dew_per_minute = ceil( compute_cost_idr_per_minute * (1 + margin_target) / dew_value_idr )
```

- `compute_cost_idr_per_minute` - biaya nyata STT + LLM + encode + storage/egress dibagi durasi video.
- `margin_target` - minimal 60% (jasa AI berat biasanya 70-80%).
- `dew_value_idr` - nilai rupiah 1 Dew, diputuskan bersama harga top-up.

Tarif saat ini ada di `server_elixir/lib/anticeil/features/billing/data/studio_pricing.ex`:

| Aksi | Dew |
| --- | --- |
| Clip render 720p / menit | 6 |
| Clip render 1080p / menit | 12 |
| Clip render 4K / menit | 24 |
| Desktop render | 50% dari harga server |
| Dubbing / menit | 10 |
| Thumbnail | 5 |
| Publish | 1 |

## Contoh biaya per menit video (1080p, server)

| Komponen | Asumsi | USD/menit |
| --- | --- | --- |
| STT | $0,0004 | 0,0004 |
| LLM pilih momen + hook | $0,0003 | 0,0003 |
| Encode / cut / subtitle | $0,0008 | 0,0008 |
| Storage + egress | $0,0002 | 0,0002 |
| **Total** | | **0,0017** |

Dengan kurs Rp16.500/USD: ~Rp28 per menit video.

## Margin terhadap nilai Dew

12 Dew/menit (1080p server). Dengan margin target 70%, Dew minimum per menit yang sehat:

| Nilai 1 Dew | Pendapatan/menit | Margin terhadap Rp28 |
| --- | --- | --- |
| Rp10 | Rp120 | 77% |
| Rp25 | Rp300 | 91% |
| Rp50 | Rp600 | 95% |

Artinya tarif 12 Dew/menit masih sehat untuk semua skenario di atas. Desktop (6 Dew/menit) tetap untung karena biaya encode dipindah ke perangkat user - hanya STT/LLM yang tersisa (~Rp12/menit).

## Batas yang harus dijaga

- Biaya TTS dubbing jauh lebih mahal dari encode; ukur per voice dan per bahasa sebelum menetapkan 10 Dew/menit.
- Jangan beri unlimited render. Kuota bulanan per plan:
  - Free 10 menit, Pollen 120, Nectar 500, Royal 2.000 (dari `monthly_allowance_for_plan/1`).
- Desktop mode lebih murah, jadi diskon 50% aman.

## Yang harus dikalibrasi

1. Harga STT/LLM/TTS nyata dari invoice provider.
2. Nilai 1 Dew dalam rupiah.
3. Rata-rata durasi video user (menentukan relevansi tarif per menit vs per video).
4. Egress video hasil render.

Setelah angka nyata tersedia, update tabel tarif di `StudioPricing` dan dokumen ini bersama-sama.
