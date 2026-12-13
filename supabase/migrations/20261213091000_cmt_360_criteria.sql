-- Evaluation forms and their criteria, from "parameter evaluasi vendor (CMT).xlsx".
-- Levels: 1 = Buruk, 2 = Kurang, 3 = Sedang, 4 = Baik (N/A = not scored).

insert into cmt_360.evaluation_forms (code, name, form_no, description) values
  ('CSI', 'Customer Satisfaction Index (Operation)', 'MFA-FM-DCC-032', 'Survey kepuasan pelanggan bulanan oleh Operation'),
  ('CMT', 'Evaluasi Kinerja Kontraktor', 'MFA-FM-CMT-001', 'Penilaian evaluasi kinerja kontraktor per periode kontrak')
on conflict (code) do nothing;

insert into cmt_360.criteria (form_code, code, aspect, title, sort_order, levels) values
-- ---------------------------------------------------------------- CMT
('CMT', 'I.1', 'I. Aspek Legalitas & Administrasi', 'Kesesuaian KBLI dengan jenis pekerjaan yang dikerjakan (77395 & 78101)', 10, '{
  "1": "Tidak memiliki Nomor Induk Berusaha Berbasis Risiko",
  "2": "Memiliki NIB RBA tetapi KBLI belum sesuai dengan bidang kerja",
  "3": "Memiliki NIB RBA dengan salah satu nomor KBLI yang sesuai dengan bidang kerja",
  "4": "Memiliki NIB RBA kedua nomor KBLI sesuai dengan bidang kerja"}'),
('CMT', 'I.2', 'I. Aspek Legalitas & Administrasi', 'Penyampaian laporan CSMS sesuai waktu yang disepakati dalam kontrak', 20, '{
  "1": "Tidak memberikan laporan CSMS setiap bulan",
  "2": "Menyampaikan laporan CSMS setiap bulannya ≥ 3 hari",
  "3": "Menyampaikan laporan CSMS setiap bulannya ≤ 3 hari",
  "4": "Menyampaikan laporan CSMS setiap bulannya tepat waktu tanggal 27"}'),
('CMT', 'II.1', 'II. Aspek Teknis', 'Kesesuaian umur alat berat sesuai standar (maksimum 5 tahun)', 30, '{
  "1": "Umur alat berat yang digunakan > 10 tahun",
  "2": "Umur alat berat yang digunakan ≥ 8-10 tahun",
  "3": "Umur alat berat yang digunakan ≥ 6-7 tahun",
  "4": "Umur alat berat sesuai kontrak kerjasama ≤ 5 tahun"}'),
('CMT', 'II.2', 'II. Aspek Teknis', 'Pengelolaan Sarana Prasarana Instalasi dan Perawatan (SPIP) /1000 HM', 40, '{
  "1": "Laporan perawatan berkala dilakukan 0-3 kali dalam satu periode",
  "2": "Laporan perawatan berkala dilakukan 4-6 kali dalam satu periode",
  "3": "Laporan perawatan berkala dilakukan 7-9 kali dalam satu periode",
  "4": "Laporan perawatan berkala dilakukan ≥ 10 kali dalam satu periode"}'),
('CMT', 'III.1', 'III. Aspek Operasional', 'Efisiensi operasional (rasio konsumsi BBM)', 50, '{
  "1": "Rasio konsumsi BBM ≥ 10% di atas ketentuan kontrak",
  "2": "Rasio konsumsi BBM ≥ 1% di atas ketentuan kontrak",
  "3": "Rasio konsumsi BBM sesuai dengan ketentuan dalam kontrak kerjasama",
  "4": "Rasio konsumsi BBM ≤ dari ketentuan dalam kontrak kerjasama"}'),
('CMT', 'III.2', 'III. Aspek Operasional', 'Kepatuhan regulasi (Penanggung Jawab Operasional)', 60, '{
  "1": "Kontraktor tidak memiliki Penanggung Jawab Operasional (PJO)",
  "2": "Kontraktor tidak memiliki PJO ≤ 3 bulan",
  "3": "Kontraktor memiliki PJO tetapi belum/expired POP",
  "4": "Kontraktor memiliki PJO dan sudah POP"}'),
('CMT', 'IV.1', 'IV. Aspek Kinerja dan Evaluasi Berkelanjutan', 'Fasilitas workshop untuk pemeliharaan rutin di dalam area operasional', 70, '{
  "1": "Kontraktor tidak menyediakan fasilitas workshop",
  "2": "Workshop ≥ 5 KM di luar area operasional",
  "3": "Workshop ≤ 5 KM di luar area operasional",
  "4": "Workshop di area operasional"}'),
('CMT', 'IV.2', 'IV. Aspek Kinerja dan Evaluasi Berkelanjutan', 'Rata-rata pencapaian physical availability sesuai kontrak (85%)', 80, '{
  "1": "Rata-rata PA ≤ 50%",
  "2": "Rata-rata PA 51% - 75%",
  "3": "Rata-rata PA 76% - 85%",
  "4": "Rata-rata PA ≥ 86%"}'),
('CMT', 'IV.3', 'IV. Aspek Kinerja dan Evaluasi Berkelanjutan', 'Performance pencapaian Customer Satisfaction Index (CSI)', 90, '{
  "1": "CSI nilai \"BAIK\" 0 kali (belum pernah)",
  "2": "CSI nilai \"BAIK\" 1-4 kali",
  "3": "CSI nilai \"BAIK\" 5-8 kali",
  "4": "CSI nilai \"BAIK\" 9-12 kali"}'),
('CMT', 'V.1', 'V. Aspek Keuangan', 'Pembayaran mengikuti kesepakatan dalam kontrak kerjasama', 100, '{
  "1": "Meminta term of payment 45 hari lebih cepat dari kontrak",
  "2": "Meminta term of payment 30 hari lebih cepat dari kontrak",
  "3": "Realisasi term of payment sesuai kontrak (60 hari)",
  "4": "Term of payment dapat lebih lama 15 hari dari kontrak"}'),
('CMT', 'V.2', 'V. Aspek Keuangan', 'Harga kompetitif dan konsisten (kepatuhan PPN)', 110, '{
  "1": "Mempunyai hutang PPN atas transaksi dengan Mifa > 3 tahun",
  "2": "Mempunyai hutang PPN atas transaksi dengan Mifa 1 - 3 tahun",
  "3": "Mempunyai hutang PPN atas transaksi yang sedang berjalan",
  "4": "Rutin membayar PPN dan memberikan copy SSP"}'),
('CMT', 'VI.1', 'VI. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'Rata-rata pencapaian KPLH (100%), OHSAP (95%) & CSMS', 120, '{
  "1": "Rata-rata KPLH, OHSAP & CSMS ≤ 50%",
  "2": "Rata-rata KPLH, OHSAP & CSMS 51% - 75%",
  "3": "Rata-rata KPLH, OHSAP & CSMS 76% - 95%",
  "4": "Rata-rata KPLH, OHSAP & CSMS ≥ 96%"}'),
('CMT', 'VI.2', 'VI. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'Pelaporan limbah B3', 130, '{
  "1": "Tidak menyerahkan limbah B3 atau 0-3 kali dalam satu periode",
  "2": "Menyerahkan limbah B3 4-6 kali dalam satu periode",
  "3": "Menyerahkan limbah B3 7-10 kali dalam satu periode",
  "4": "Menyerahkan limbah B3 11-12 kali dalam satu periode"}'),
-- ---------------------------------------------------------------- CSI
('CSI', 'A.1', 'A. Services', 'Pencapaian target & actual performance unit (PA)', 10, '{
  "1": "Rata-rata PA unit periode saat ini & sebelumnya 0% - 50%",
  "2": "Rata-rata PA unit 51% - 65%",
  "3": "Rata-rata PA unit 66% - 84%",
  "4": "Rata-rata PA unit 85% - 100%"}'),
('CSI', 'A.2', 'A. Services', 'Kepatuhan dalam administrasi time sheet', 20, '{
  "1": "Rekonsiliasi time sheet dilakukan ≥ 7 hari",
  "2": "Rekonsiliasi time sheet dilakukan ≥ 4 hari",
  "3": "Rekonsiliasi time sheet dilakukan ≥ 2 hari",
  "4": "Rekonsiliasi time sheet tepat waktu (1x24 jam)"}'),
('CSI', 'A.3', 'A. Services', 'Laporan P2H', 30, '{
  "1": "P2H 10-15 hari dalam satu bulan",
  "2": "P2H 16-20 hari dalam satu bulan",
  "3": "P2H 21-26 hari dalam satu bulan",
  "4": "P2H ≥ 27 hari dalam satu bulan"}'),
('CSI', 'B.1', 'B. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'SPIP: laporan sarana prasarana instalasi dan perawatan', 40, '{
  "1": "Tidak menyampaikan laporan perawatan berkala dan unpredictable",
  "2": "Melaporkan perawatan berkala tetapi tidak menyerahkan limbah B3",
  "3": "Melaporkan perawatan berkala yang jatuh tempo bulan berikutnya",
  "4": "Melaporkan perawatan berkala dan menyerahkan limbah B3 sesuai jumlah alat"}'),
('CSI', 'B.2', 'B. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'Kelayakan alat berat (breakdown unschedule)', 50, '{
  "1": "Breakdown unschedule ≥ 3 kali dalam satu periode",
  "2": "Breakdown unschedule ≥ 2 kali dalam satu periode",
  "3": "Breakdown unschedule ≥ 1 kali dalam satu periode",
  "4": "Tidak ada breakdown unschedule dalam satu periode"}'),
('CSI', 'B.3', 'B. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'Pencapaian OHSAP', 60, '{
  "1": "Pencapaian OHSAP 0% - 50%",
  "2": "Pencapaian OHSAP 51% - 65%",
  "3": "Pencapaian OHSAP 66% - 84%",
  "4": "Pencapaian OHSAP 85% - 100%"}'),
('CSI', 'B.4', 'B. Keselamatan Pertambangan dan Lingkungan Hidup (KPLH)', 'Pencapaian KPLH', 70, '{
  "1": "Terjadi insiden alat berat",
  "2": "PJO tidak hadir KPLH dan temuan inspeksi belum close",
  "3": "PJO hadir KPLH dan temuan inspeksi belum close",
  "4": "PJO comply aturan K3LH Mifa (RTP inspeksi, hadir KPLH, zero insiden)"}'),
('CSI', 'C.1', 'C. Support', 'Partisipasi Hai doc (pengelolaan karyawan)', 80, '{
  "1": "Pencapaian Hai doc 0% - 50%",
  "2": "Pencapaian Hai doc 51% - 75%",
  "3": "Pencapaian Hai doc 76% - 85%",
  "4": "Pencapaian Hai doc 86% - 100%"}'),
('CSI', 'C.2', 'C. Support', 'Penyampaian laporan CSMS', 90, '{
  "1": "Tidak memberikan laporan CSMS",
  "2": "Menyampaikan laporan CSMS ≥ 3 hari dari tanggal 27",
  "3": "Menyampaikan laporan CSMS tepat pada tanggal 27",
  "4": "Menyampaikan laporan CSMS ≤ 3 hari dari tanggal 27"}'),
('CSI', 'C.3', 'C. Support', 'Rasio konsumsi BBM (efisiensi operasional)', 100, '{
  "1": "Konsumsi BBM ≥ 6% di atas rasio",
  "2": "Konsumsi BBM 1-5% di atas rasio",
  "3": "Konsumsi BBM sesuai dengan rasio",
  "4": "Konsumsi BBM ≤ rasio"}')
on conflict (form_code, code, title) do nothing;
