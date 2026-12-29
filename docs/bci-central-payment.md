# Akun BCI untuk Payment (akses internal)
- Pemohon tetap menggunakan Invoice seperti sebelumnya. Login email/password dan pendaftaran tetap ada; akun tanpa peran ADMIN atau FINANCE tidak dapat dipasangkan.
- Tautkan melalui Akun BCI dengan email/password Payment yang sudah terdaftar. ADMIN Payment memerlukan akun admin BCI yang aktif; FINANCE Payment memerlukan anggota BCI yang aktif. Identitas/role dari browser tidak dipercaya, dan tidak ada pencocokan email otomatis.
- Worker memvalidasi token ke endpoint tetap portal kemudian meneruskan hanya bukti identitas dan versi akun ke bridge bertanda tangan. Pemetaan unik berada di akun asli (tanpa skema/migrasi baru); invoice, bukti, ID akun, hak akses, dan password tidak diubah.
- Akun lama tetap valid. Admin Payment dapat memutus tautan dari daftar akun; perubahan role, penonaktifan dan reset/perubahan password mencabut tautan. Sesi SSO mengikuti masa sesi native; putus tautan langsung membuat sesi tersebut tidak valid. Logout BCI menghapus cookie yang dibuat oleh SSO saja.
- Aktivasi: deploy backend dan portal, cek callback dengan token sintetis tidak valid (403, tanpa cookie), kemudian aktifkan PAYMENT_SSO_ENABLED=true pada portal. Verifikasi login lama, daftar aplikasi, dan endpoint privat; jangan aktifkan bila ada kegagalan. Tidak ada izin Google tambahan.

Cloudflare: `global_fetch_strictly_public` mengarahkan subrequest ke hostname portal melalui rute publik Cloudflare, bukan langsung ke origin. Token tetap dikirim hanya ke endpoint tetap melalui HTTPS tanpa redirect; backend tetap memvalidasi identitas dan menolak jika layanan gagal.

Callback memakai header Cache-Control/Pragma dan tidak mengikuti redirect agar kompatibel dengan runtime Worker yang digunakan.
