---
name: kartun-lidi
description: "Animasi Kartun Lidi": short video kartun menegak (1080x1920, 60-95 s) dalam Bahasa Melayu tentang berita / info rakyat (contoh: Terengganu, nafkah anak), watak kartun "lidi" 2D dalam dunia 3D, VO dialek (pengguna rakam sendiri di Google AI Studio), subtitle ejaan baku, muzik + SFX sintetik, dan copywriting TikTok. Guna bila pengguna sebut "kartun lidi", "animasi kartun lidi", "buat content macam Kasut Mulut Ikan", atau minta short kartun info dari satu berita.
---

# Animasi Kartun Lidi

Contoh siap: `nafkah_short/KASUT_MULUT_IKAN.mp4` (95 s). Semua sumber ada di `nafkah_short/`
(SCRIPT.md, voice/, remotion/src, remotion/audio/nafkah_audio.py, remotion/nk-stills.mjs).
Gaya visual dari skill `cartoon-3d-short` (repo github.com/mromidev/claude-animated-shorts). Jika skill itu
tiada dalam sesi, pasang dahulu: salin repo ke `~/.claude/skills/cartoon-3d-short/`.

## Peraturan pengguna (wajib)
- Bahasa Melayu. **Subtitle = ejaan baku.** Hanya VO dalam dialek (contoh: Terengganu).
- Fakta & angka mesti tepat dari sumber berita; watak & keluarga = rekaan. Tulis sumber dalam SCRIPT.md dan caption.
- Nada: bermaklumat + emosi + success story negeri untuk rakyat.
- Watermark hanya jika pengguna minta (dulu guna "Aeman SWDbot.io").
- Commit + push semua hasil ke cawangan kerja sesi.

## Aliran kerja
1. **Skrip** (~170 perkataan, 10 baris): HOOK → SETTING (watak) → MASALAH (visual kunci lucu, cth "kasut mulut ikan")
   → SALAH FAHAM → SNAP ("Rupanya…") → FAKTA → AKIBAT → KEJAYAAN (angka) → JURANG / perbandingan → CALLBACK visual kunci + CTA.
   Simpan `<projek>/SCRIPT.md`.
2. **Prompt VO Google AI Studio** untuk pengguna: emosi, dialek (cth Terengganu, tekan bunyi "e" dan "g"),
   beri teks dalam ejaan dialek. Pengguna muat naik WAV.
3. **Masa perkataan**: faster-whisper "medium", int8, language "ms". Nyahkod audio dengan ffmpeg ke numpy
   (kwarg `metadata_errors` PyAV tidak serasi). Simpan `voice/words_raw.json` ({w,s,e}).
4. **Remotion** di `~/remotion-shorts` (remotion 4.0.548, three 0.187, @remotion/three, @react-three/fiber 9,
   @react-three/postprocessing 3, postprocessing 6, react 19). Salin `nafkah_short/remotion/src` sebagai templat:
   `story.ts` (SHOTS, W word beats, TRACKS kamera, SUBS ejaan baku), `world.ts` (dunia), `cast.ts` (stage per scene),
   `toon.ts` (watak: tudung, songkok, hands/item), `paint2.ts` (tekstur tempatan).
5. **Stills**: `node scripts/nk-stills.mjs out/r1/s_ <frame,frame,...> 0.5` → buat contact sheet, semak setiap shot.
6. **Bunyi**: `python3 audio/nafkah_audio.py voice.wav words.json out/audio` (perlu scipy; guna dsp.py,
   instruments.py, sfx_gen.py dari skill). Ubah W, SHOT_STARTS, seksyen muzik. Sasaran: mix -14 LUFS, TP < -1 dBTP,
   muzik di-duck -6 dB semasa bercakap.
7. **Render** (CPU sahaja, ~2.2 s/frame, ~1.5 j untuk 95 s), jalankan di latar:
   ```
   npx remotion render src/index.ts <Comp> out/x_720.mp4 --concurrency=4 --scale=0.6666666666666666 \
     --props='{"post":{"dpr":0.6666666666666666}}' --gl=swangle \
     --browser-executable=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome --timeout=300000 --muted --crf=14
   ```
   Kemudian: `ffmpeg -i x_720.mp4 -i mix.wav -map 0:v:0 -map 1:a:0 -vf scale=1080:1920:flags=lanczos -c:v libx264 -crf 18 -c:a aac -b:a 192k -movflags +faststart OUT.mp4`
8. **QA**: contact sheet setiap 45 frame; signalstats YAVG untuk cari frame rosak (lonjakan satu frame).
9. **Copywriting TikTok** (lihat bawah). Commit video + sumber, hantar fail kepada pengguna.

## Pelajaran teknikal (jangan ulang kesilapan)
- Still/render kosong (hanya warna latar): EffectComposer tidak lukis pada draw pertama dalam mod render.
  Penyelesaian dalam `Nafkah.tsx`: 3 frame pertama setiap kanvas → delayRender + `advance()` dalam 3 rAF;
  frame seterusnya → hanya tunggu 2 rAF (tanpa advance tambahan) sebelum continueRender. Tanpa tunggu rAF,
  ~7 % frame rosak (imej berjubin). Advance tambahan setiap frame = 5x lebih perlahan.
- R3F clamp dpr ≥ 1: `--scale` sahaja tidak kecilkan buffer; guna `post.dpr`. Scale mesti tepat
  (0.6666666666666666), jika tidak tinggi = 1280.06 dan stitch gagal.
- Watak hanya ada pandangan depan/sisi (tiada belakang): kamera mesti di hadapan watak yang berjalan.
- Kamera pandang +z: kanan skrin = -x.
- InstancedMesh yang `count` berubah: set `frustumCulled = false` (bounding sphere dicache masa count=1).
- Masa dunia (`t`) dalam world.ts = saat global, bukan saat dalam shot.
- Jangan letak kamera di belakang pokok/prop: semak kedudukan palm dalam world.ts.
- Fail video > 50 MB: GitHub beri amaran tapi push berjaya (had 100 MB).

## Templat copywriting TikTok
- Cover: soalan pendek + emoji (cth "Tuntut nafkah anak, RM0 kos peguam?").
- Teks skrin 3 s pertama: fakta paling mengejut.
- Caption: masalah emosi (visual kunci) → "Ramai tak tahu:" fakta → 2 angka dengan ✅ ⚖️ → CTA "Share pada yang perlu tahu" → sumber.
- 6-8 hashtag: topik + negeri + institusi + #fyp #fypmalaysia #animasi.
- Komen pin: langkah praktikal (ke mana pergi). Soalan pendapat untuk komen.
- Post 8.30-10.30 malam atau 12.30-1.30 tengah hari. Kekalkan VO dialek.
- Jangan besar-besarkan (cth bantuan untuk asnaf sahaja, bukan "percuma untuk semua").
