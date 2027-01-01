<?php
/**
 * Konfigurasi Panel Admin Rak Buku Cera (admindata.php)
 *
 * PENTING:
 * 1. Segera ganti ADMIN_PASSWORD sebelum upload ke cPanel!
 * 2. Untuk mulai cepat tanpa MongoDB, biarkan STORAGE_MODE = 'json'.
 * 3. Setelah ekstensi MongoDB di cPanel aktif & Composer selesai dipasang,
 *    ubah STORAGE_MODE = 'mongodb' dan isi MONGODB_URI dari MongoDB Atlas.
 */

// Mencegah file ini diakses langsung lewat browser
if (basename($_SERVER['PHP_SELF'] ?? '') === basename(__FILE__)) {
    http_response_code(403);
    exit('Akses ditolak.');
}

return [
    // Mode penyimpanan: 'json' (langsung jalan) atau 'mongodb' (MongoDB Atlas)
    'storage_mode' => 'json',

    // Kredensial login admin (WAJIB diganti saat online!)
    'admin_username' => 'admin',
    // Kamu bisa isi password biasa di bawah ATAU hash bcrypt dari password_hash().
    // Untuk keamanan terbaik di cPanel, ganti dengan hash bcrypt.
    'admin_password' => 'cera2027',

    // Lokasi file data JSON untuk website utama
    'json_path' => __DIR__ . '/data/data.json',

    // Konfigurasi MongoDB Atlas (dipakai saat storage_mode = 'mongodb')
    'mongodb_uri' => 'mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority',
    'mongodb_db'  => 'rak_buku_cera',

    // Folder tujuan upload gambar (relatif terhadap root website)
    'upload_dirs' => [
        'books'   => 'assets/books',
        'gallery' => 'assets/gallery',
        'blog'    => 'blog/gallery',
        'games'   => 'games/gallery',
    ],

    // Batas ukuran upload (5 MB)
    'max_upload_bytes' => 5 * 1024 * 1024,
];
