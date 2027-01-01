<?php
/**
 * Panel Admin Data — Rak Buku Cera (admindata.php)
 * Mendukung mode JSON (langsung jalan di cPanel) & MongoDB Atlas (via ekstensi PHP mongodb + Composer).
 * Mengelola: Buku (status otomatis Unread / Reading / Completed), Galeri, Blog, dan Permainan.
 */
declare(strict_types=1);

$configFile = __DIR__ . '/config_admin.php';
if (!file_exists($configFile)) {
    http_response_code(500);
    exit('File config_admin.php tidak ditemukan. Pastikan config_admin.php berada satu folder dengan admindata.php.');
}
$config = require $configFile;

// Session aman
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}
$csrfToken = $_SESSION['csrf_token'];

function e(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

function normalize_book_key(string $title): string {
    return strtolower(preg_replace('/\s+/', ' ', trim($title)));
}

function compute_book_status(float $progress): string {
    if ($progress <= 0) {
        return 'Unread';
    }
    if ($progress >= 100) {
        return 'Completed';
    }
    return 'Reading';
}

function clamp_progress($value): float {
    $num = is_numeric($value) ? (float)$value : 0.0;
    if ($num < 0) $num = 0.0;
    if ($num > 100) $num = 100.0;
    return round($num, 1);
}

function format_progress(float $value): string {
    return (floor($value) == $value) ? (string)(int)$value : (string)$value;
}

function load_json_raw(string $path): array {
    if (!file_exists($path)) {
        return [
            'currentlyReading' => [],
            'readingList'      => [],
            'targetList'       => [],
            'gallery'          => [],
            'blog'             => [],
            'games'            => [],
        ];
    }
    $content = file_get_contents($path);
    $decoded = json_decode($content ?: '{}', true);
    if (!is_array($decoded)) {
        return [
            'currentlyReading' => [],
            'readingList'      => [],
            'targetList'       => [],
            'gallery'          => [],
            'blog'             => [],
            'games'            => [],
        ];
    }
    foreach (['currentlyReading', 'readingList', 'targetList', 'gallery', 'blog', 'games'] as $key) {
        if (!isset($decoded[$key]) || !is_array($decoded[$key])) {
            $decoded[$key] = [];
        }
    }
    return $decoded;
}

function combine_books_from_raw(array $raw): array {
    $seen = [];
    $books = [];
    foreach (['currentlyReading', 'readingList', 'targetList'] as $source) {
        foreach ($raw[$source] ?? [] as $book) {
            if (!is_array($book) || empty($book['title'])) continue;
            $key = normalize_book_key((string)$book['title']);
            if (isset($seen[$key])) {
                // Pertahankan reviews bila ada di entri duplikat
                $idx = $seen[$key];
                if (empty($books[$idx]['reviews']) && !empty($book['reviews'])) {
                    $books[$idx]['reviews'] = $book['reviews'];
                }
                continue;
            }
            $progress = clamp_progress($book['progress'] ?? 0);
            $status = compute_book_status($progress);
            $entry = [
                'id'       => (string)($book['id'] ?? ('book_' . substr(md5($key), 0, 10))),
                'title'    => (string)($book['title'] ?? ''),
                'author'   => (string)($book['author'] ?? ''),
                'cover'    => (string)($book['cover'] ?? ''),
                'progress' => $progress,
                'status'   => $status,
                'sinopsis' => (string)($book['sinopsis'] ?? ''),
            ];
            if (!empty($book['reviews']) && is_array($book['reviews'])) {
                $entry['reviews'] = $book['reviews'];
            }
            $seen[$key] = count($books);
            $books[] = $entry;
        }
    }
    return $books;
}

function load_state_from_json(string $path): array {
    $raw = load_json_raw($path);
    $books = combine_books_from_raw($raw);

    $gallery = [];
    foreach ($raw['gallery'] as $i => $item) {
        if (!is_array($item)) continue;
        $gallery[] = [
            'id'        => (string)($item['id'] ?? ('gal_' . $i)),
            'title'     => (string)($item['title'] ?? ''),
            'image'     => (string)($item['image'] ?? ''),
            'senandika' => (string)($item['senandika'] ?? ''),
        ];
    }

    $blog = [];
    foreach ($raw['blog'] as $i => $item) {
        if (!is_array($item)) continue;
        $blog[] = [
            'id'      => (string)($item['id'] ?? ('blog_' . $i)),
            'title'   => (string)($item['title'] ?? ''),
            'image'   => (string)($item['image'] ?? ''),
            'excerpt' => (string)($item['excerpt'] ?? ''),
            'link'    => (string)($item['link'] ?? ''),
        ];
    }

    $games = [];
    foreach ($raw['games'] as $i => $item) {
        if (!is_array($item)) continue;
        $games[] = [
            'id'      => (string)($item['id'] ?? ('game_' . $i)),
            'title'   => (string)($item['title'] ?? ''),
            'image'   => (string)($item['image'] ?? ''),
            'excerpt' => (string)($item['excerpt'] ?? ''),
            'link'    => (string)($item['link'] ?? ''),
        ];
    }

    return [
        'books'   => $books,
        'gallery' => $gallery,
        'blog'    => $blog,
        'games'   => $games,
    ];
}

function save_state_to_json(string $path, array $state): bool {
    $dir = dirname($path);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    if (file_exists($path)) {
        @copy($path, $dir . '/data.backup.json');
    }

    $currentlyReading = [];
    $readingList = [];
    $targetList = [];

    foreach ($state['books'] as $book) {
        $progress = clamp_progress($book['progress'] ?? 0);
        $status = compute_book_status($progress);
        $clean = [
            'title'    => (string)($book['title'] ?? ''),
            'author'   => (string)($book['author'] ?? ''),
            'cover'    => (string)($book['cover'] ?? ''),
            'progress' => $progress,
            'status'   => $status,
            'sinopsis' => (string)($book['sinopsis'] ?? ''),
        ];
        if (!empty($book['reviews']) && is_array($book['reviews'])) {
            $clean['reviews'] = $book['reviews'];
        }

        if ($status === 'Reading') {
            $currentlyReading[] = $clean;
        } elseif ($status === 'Completed') {
            $readingList[] = $clean;
        } else {
            $targetList[] = $clean;
        }
    }

    $output = [
        'currentlyReading' => $currentlyReading,
        'readingList'      => $readingList,
        'targetList'       => $targetList,
        'gallery'          => array_values(array_map(fn($g) => [
            'title'     => (string)($g['title'] ?? ''),
            'image'     => (string)($g['image'] ?? ''),
            'senandika' => (string)($g['senandika'] ?? ''),
        ], $state['gallery'])),
        'blog'             => array_values(array_map(fn($b) => [
            'title'   => (string)($b['title'] ?? ''),
            'image'   => (string)($b['image'] ?? ''),
            'excerpt' => (string)($b['excerpt'] ?? ''),
            'link'    => (string)($b['link'] ?? ''),
        ], $state['blog'])),
        'games'            => array_values(array_map(fn($g) => [
            'title'   => (string)($g['title'] ?? ''),
            'image'   => (string)($g['image'] ?? ''),
            'excerpt' => (string)($g['excerpt'] ?? ''),
            'link'    => (string)($g['link'] ?? ''),
        ], $state['games'])),
    ];

    $encoded = json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        return false;
    }
    return file_put_contents($path, $encoded, LOCK_EX) !== false;
}

// --- Koneksi MongoDB (opsional, aktif bila storage_mode = 'mongodb') ---
$activeMode = 'json';
$mongoDb = null;
$mongoError = null;

if (($config['storage_mode'] ?? 'json') === 'mongodb') {
    $autoloadPath = __DIR__ . '/vendor/autoload.php';
    if (!extension_loaded('mongodb')) {
        $mongoError = 'Ekstensi PHP "mongodb" belum aktif di cPanel. Sementara menggunakan mode JSON.';
    } elseif (!file_exists($autoloadPath)) {
        $mongoError = 'Folder vendor/ (Composer mongodb/mongodb) belum terpasang. Sementara menggunakan mode JSON.';
    } else {
        try {
            require_once $autoloadPath;
            $client = new MongoDB\Client($config['mongodb_uri']);
            $mongoDb = $client->selectDatabase($config['mongodb_db']);
            // Tes ping ringan
            $mongoDb->command(['ping' => 1]);
            $activeMode = 'mongodb';
        } catch (Throwable $ex) {
            $mongoError = 'Gagal terhubung ke MongoDB: ' . $ex->getMessage() . '. Sementara menggunakan mode JSON.';
            $mongoDb = null;
            $activeMode = 'json';
        }
    }
}

function mongo_doc_to_array($doc, string $type): array {
    $arr = json_decode(json_encode($doc), true);
    $id = '';
    if (isset($doc['_id'])) {
        $id = (string)$doc['_id'];
    }
    if ($type === 'books') {
        $progress = clamp_progress($arr['progress'] ?? 0);
        $entry = [
            'id'       => $id,
            'title'    => (string)($arr['title'] ?? ''),
            'author'   => (string)($arr['author'] ?? ''),
            'cover'    => (string)($arr['cover'] ?? ''),
            'progress' => $progress,
            'status'   => compute_book_status($progress),
            'sinopsis' => (string)($arr['sinopsis'] ?? ''),
        ];
        if (!empty($arr['reviews']) && is_array($arr['reviews'])) {
            $entry['reviews'] = $arr['reviews'];
        }
        return $entry;
    }
    if ($type === 'gallery') {
        return [
            'id'        => $id,
            'title'     => (string)($arr['title'] ?? ''),
            'image'     => (string)($arr['image'] ?? ''),
            'senandika' => (string)($arr['senandika'] ?? ''),
        ];
    }
    return [
        'id'      => $id,
        'title'   => (string)($arr['title'] ?? ''),
        'image'   => (string)($arr['image'] ?? ''),
        'excerpt' => (string)($arr['excerpt'] ?? ''),
        'link'    => (string)($arr['link'] ?? ''),
    ];
}

function load_state_from_mongo($mongoDb): array {
    $state = ['books' => [], 'gallery' => [], 'blog' => [], 'games' => []];
    foreach (['books', 'gallery', 'blog', 'games'] as $col) {
        $cursor = $mongoDb->selectCollection($col)->find([], ['sort' => ['order' => 1, '_id' => 1]]);
        foreach ($cursor as $doc) {
            $state[$col][] = mongo_doc_to_array($doc, $col);
        }
    }
    return $state;
}

function mongo_filter_by_id(string $id): array {
    if (preg_match('/^[a-f0-9]{24}$/i', $id) && class_exists('MongoDB\BSON\ObjectId')) {
        return ['_id' => new MongoDB\BSON\ObjectId($id)];
    }
    return ['_id' => $id];
}

function sync_mongo_to_json($mongoDb, string $jsonPath): bool {
    $state = load_state_from_mongo($mongoDb);
    return save_state_to_json($jsonPath, $state);
}

function handle_image_upload(string $inputName, string $type, array $config, ?string &$errorMsg): ?string {
    if (empty($_FILES[$inputName]) || $_FILES[$inputName]['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    $file = $_FILES[$inputName];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        $errorMsg = 'Upload file gagal (kode error: ' . (int)$file['error'] . ').';
        return null;
    }
    if ($file['size'] > ($config['max_upload_bytes'] ?? 5242880)) {
        $errorMsg = 'Ukuran gambar terlalu besar (maksimal 5 MB).';
        return null;
    }
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    if (!in_array($ext, $allowedExt, true)) {
        $errorMsg = 'Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.';
        return null;
    }
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);
        $allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!in_array($mime, $allowedMime, true)) {
            $errorMsg = 'File yang diunggah bukan gambar yang valid.';
            return null;
        }
    }

    $relDir = $config['upload_dirs'][$type] ?? 'assets/uploads';
    $absDir = __DIR__ . '/' . $relDir;
    if (!is_dir($absDir)) {
        if (!@mkdir($absDir, 0755, true)) {
            $errorMsg = 'Tidak bisa membuat folder upload: ' . $relDir;
            return null;
        }
    }

    $baseName = pathinfo($file['name'], PATHINFO_FILENAME);
    $safeBase = preg_replace('/[^a-zA-Z0-9_-]+/', '-', $baseName);
    $safeBase = trim($safeBase, '-');
    if ($safeBase === '') {
        $safeBase = $type;
    }
    $finalName = $safeBase . '-' . date('YmdHis') . '-' . substr(bin2hex(random_bytes(3)), 0, 6) . '.' . $ext;
    $destPath = $absDir . '/' . $finalName;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        $errorMsg = 'Gagal memindahkan file upload ke server.';
        return null;
    }

    return $relDir . '/' . $finalName;
}

function verify_password(string $input, string $stored): bool {
    if (str_starts_with($stored, '$2y$') || str_starts_with($stored, '$2a$') || str_starts_with($stored, '$argon2')) {
        return password_verify($input, $stored);
    }
    return hash_equals($stored, $input);
}

// --- Handle Login / Logout ---
$flash = $_SESSION['flash'] ?? null;
unset($_SESSION['flash']);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'login') {
    $postedCsrf = $_POST['csrf_token'] ?? '';
    if (!hash_equals($csrfToken, $postedCsrf)) {
        $flash = ['type' => 'error', 'text' => 'Token keamanan tidak valid. Silakan muat ulang halaman.'];
    } else {
        $user = trim((string)($_POST['username'] ?? ''));
        $pass = (string)($_POST['password'] ?? '');
        if (hash_equals((string)$config['admin_username'], $user) && verify_password($pass, (string)$config['admin_password'])) {
            session_regenerate_id(true);
            $_SESSION['cera_admin_logged_in'] = true;
            $_SESSION['cera_admin_user'] = $user;
            header('Location: admindata.php');
            exit;
        }
        $flash = ['type' => 'error', 'text' => 'Username atau password salah.'];
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'logout') {
    $_SESSION = [];
    session_destroy();
    header('Location: admindata.php');
    exit;
}

$isLoggedIn = !empty($_SESSION['cera_admin_logged_in']);

// --- Handle CRUD & Sinkronisasi ---
$activeTab = $_GET['tab'] ?? 'books';
if (!in_array($activeTab, ['books', 'gallery', 'blog', 'games'], true)) {
    $activeTab = 'books';
}

if ($isLoggedIn && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = (string)($_POST['action'] ?? '');
    $postedCsrf = (string)($_POST['csrf_token'] ?? '');
    $redirectTab = (string)($_POST['tab'] ?? $activeTab);
    if (!in_array($redirectTab, ['books', 'gallery', 'blog', 'games'], true)) {
        $redirectTab = 'books';
    }

    if (!hash_equals($csrfToken, $postedCsrf)) {
        $_SESSION['flash'] = ['type' => 'error', 'text' => 'Token CSRF tidak valid.'];
        header('Location: admindata.php?tab=' . urlencode($redirectTab));
        exit;
    }

    try {
        if ($action === 'sync_json_to_mongo') {
            if ($activeMode !== 'mongodb' || !$mongoDb) {
                throw new RuntimeException('MongoDB belum terhubung.');
            }
            $jsonState = load_state_from_json($config['json_path']);
            foreach (['books', 'gallery', 'blog', 'games'] as $col) {
                $collection = $mongoDb->selectCollection($col);
                $collection->deleteMany([]);
                $order = 0;
                $docs = [];
                foreach ($jsonState[$col] as $item) {
                    $doc = $item;
                    unset($doc['id']);
                    $doc['order'] = $order++;
                    $docs[] = $doc;
                }
                if (!empty($docs)) {
                    $collection->insertMany($docs);
                }
            }
            $_SESSION['flash'] = ['type' => 'success', 'text' => 'Berhasil mengimpor seluruh data dari data.json ke MongoDB!'];
        } elseif ($action === 'sync_mongo_to_json') {
            if ($activeMode !== 'mongodb' || !$mongoDb) {
                throw new RuntimeException('MongoDB belum terhubung.');
            }
            if (sync_mongo_to_json($mongoDb, $config['json_path'])) {
                $_SESSION['flash'] = ['type' => 'success', 'text' => 'Berhasil mengekspor data dari MongoDB ke data/data.json!'];
            } else {
                throw new RuntimeException('Gagal menulis file data/data.json. Cek izin folder (chmod 755/644).');
            }
        } elseif ($action === 'save_item') {
            $type = $redirectTab;
            $itemId = trim((string)($_POST['item_id'] ?? ''));
            $isEdit = $itemId !== '';

            $uploadError = null;
            $uploadedPath = handle_image_upload('image_file', $type, $config, $uploadError);
            if ($uploadError !== null) {
                throw new RuntimeException($uploadError);
            }

            $title = trim((string)($_POST['title'] ?? ''));
            if ($title === '') {
                throw new RuntimeException('Judul wajib diisi.');
            }

            $imageValue = $uploadedPath ?? trim((string)($_POST['image_url'] ?? ''));

            if ($type === 'books') {
                $progress = clamp_progress($_POST['progress'] ?? 0);
                $status = compute_book_status($progress);
                $payload = [
                    'title'    => $title,
                    'author'   => trim((string)($_POST['author'] ?? '')),
                    'cover'    => $imageValue,
                    'progress' => $progress,
                    'status'   => $status,
                    'sinopsis' => trim((string)($_POST['sinopsis'] ?? '')),
                ];
            } elseif ($type === 'gallery') {
                $payload = [
                    'title'     => $title,
                    'image'     => $imageValue,
                    'senandika' => trim((string)($_POST['senandika'] ?? '')),
                ];
            } else {
                $payload = [
                    'title'   => $title,
                    'image'   => $imageValue,
                    'excerpt' => trim((string)($_POST['excerpt'] ?? '')),
                    'link'    => trim((string)($_POST['link'] ?? '')),
                ];
            }

            if ($activeMode === 'mongodb' && $mongoDb) {
                $collection = $mongoDb->selectCollection($type);
                if ($isEdit) {
                    $collection->updateOne(mongo_filter_by_id($itemId), ['$set' => $payload]);
                    $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data berhasil diperbarui di MongoDB & disinkronkan ke data.json.'];
                } else {
                    $payload['order'] = $collection->countDocuments();
                    $collection->insertOne($payload);
                    $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data baru berhasil ditambahkan ke MongoDB & disinkronkan ke data.json.'];
                }
                sync_mongo_to_json($mongoDb, $config['json_path']);
            } else {
                $state = load_state_from_json($config['json_path']);
                if ($isEdit) {
                    $found = false;
                    foreach ($state[$type] as $idx => $existing) {
                        if ((string)$existing['id'] === $itemId) {
                            // Pertahankan reviews buku lama jika ada
                            if ($type === 'books' && !empty($existing['reviews'])) {
                                $payload['reviews'] = $existing['reviews'];
                            }
                            $payload['id'] = $existing['id'];
                            $state[$type][$idx] = $payload;
                            $found = true;
                            break;
                        }
                    }
                    if (!$found) {
                        throw new RuntimeException('Data yang akan diedit tidak ditemukan.');
                    }
                    $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data berhasil diperbarui di data.json.'];
                } else {
                    $payload['id'] = $type . '_' . bin2hex(random_bytes(4));
                    $state[$type][] = $payload;
                    $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data baru berhasil ditambahkan ke data.json.'];
                }
                if (!save_state_to_json($config['json_path'], $state)) {
                    throw new RuntimeException('Gagal menyimpan ke data/data.json. Pastikan izin file/folder dapat ditulis.');
                }
            }
        } elseif ($action === 'delete_item') {
            $type = $redirectTab;
            $itemId = trim((string)($_POST['item_id'] ?? ''));
            if ($itemId === '') {
                throw new RuntimeException('ID data tidak valid.');
            }
            if ($activeMode === 'mongodb' && $mongoDb) {
                $mongoDb->selectCollection($type)->deleteOne(mongo_filter_by_id($itemId));
                sync_mongo_to_json($mongoDb, $config['json_path']);
                $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data berhasil dihapus dari MongoDB & disinkronkan ke data.json.'];
            } else {
                $state = load_state_from_json($config['json_path']);
                $state[$type] = array_values(array_filter($state[$type], fn($item) => (string)$item['id'] !== $itemId));
                if (!save_state_to_json($config['json_path'], $state)) {
                    throw new RuntimeException('Gagal memperbarui data/data.json.');
                }
                $_SESSION['flash'] = ['type' => 'success', 'text' => 'Data berhasil dihapus dari data.json.'];
            }
        }
    } catch (Throwable $ex) {
        $_SESSION['flash'] = ['type' => 'error', 'text' => $ex->getMessage()];
    }

    header('Location: admindata.php?tab=' . urlencode($redirectTab));
    exit;
}

$state = ['books' => [], 'gallery' => [], 'blog' => [], 'games' => []];
if ($isLoggedIn) {
    $state = ($activeMode === 'mongodb' && $mongoDb)
        ? load_state_from_mongo($mongoDb)
        : load_state_from_json($config['json_path']);
}

$countReading = count(array_filter($state['books'], fn($b) => ($b['status'] ?? '') === 'Reading'));
$countCompleted = count(array_filter($state['books'], fn($b) => ($b['status'] ?? '') === 'Completed'));
$countUnread = count(array_filter($state['books'], fn($b) => ($b['status'] ?? '') === 'Unread'));
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Data | Rak Buku Cera</title>
    <link rel="icon" type="image/jpeg" href="assets/favicon.jpeg">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
    <script src="https://unpkg.com/feather-icons"></script>
    <link rel="stylesheet" href="style.css">
    <style>
        .admin-shell {
            max-width: 1280px;
            margin: 0 auto;
            padding: 36px 24px 80px;
        }
        .admin-topbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
            padding: 18px 24px;
            border-radius: 24px;
            margin-bottom: 24px;
        }
        .admin-brand {
            display: flex;
            align-items: center;
            gap: 14px;
        }
        .admin-brand img {
            height: 36px;
            width: auto;
        }
        .admin-brand h1 {
            font-size: 1.55rem;
            line-height: 1.1;
            margin: 0;
        }
        .admin-brand span {
            font-size: 0.78rem;
            font-weight: 600;
            opacity: 0.75;
        }
        .admin-top-actions {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }
        .mode-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 14px;
            border-radius: 999px;
            font-size: 0.78rem;
            font-weight: 700;
            border: 1px solid rgba(0, 0, 0, 0.08);
            background: rgba(255, 255, 255, 0.75);
        }
        .mode-pill.is-mongo {
            background: rgba(16, 185, 129, 0.16);
            color: #065f46;
            border-color: rgba(16, 185, 129, 0.35);
        }
        .mode-pill.is-json {
            background: rgba(245, 158, 11, 0.18);
            color: #92400e;
            border-color: rgba(245, 158, 11, 0.35);
        }
        .btn-pill {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 9px 18px;
            border-radius: 999px;
            border: 1px solid rgba(0, 0, 0, 0.12);
            background: rgba(255, 255, 255, 0.8);
            color: var(--text-primary);
            font-family: inherit;
            font-size: 0.84rem;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
            transition: all 0.22s ease;
        }
        .btn-pill:hover {
            background: #fff;
            transform: translateY(-1px);
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
        }
        .btn-pill.primary {
            background: #111;
            color: #fff;
            border-color: #111;
        }
        .btn-pill.primary:hover {
            background: #2b2b2b;
        }
        .btn-pill.danger {
            background: rgba(239, 68, 68, 0.12);
            color: #b91c1c;
            border-color: rgba(239, 68, 68, 0.28);
        }
        .btn-pill.danger:hover {
            background: #dc2626;
            color: #fff;
        }
        .btn-pill svg {
            width: 15px;
            height: 15px;
        }
        .alert-banner {
            padding: 13px 18px;
            border-radius: 16px;
            margin-bottom: 20px;
            font-size: 0.88rem;
            font-weight: 600;
            border: 1px solid transparent;
            backdrop-filter: blur(18px);
        }
        .alert-banner.success {
            background: rgba(16, 185, 129, 0.18);
            border-color: rgba(16, 185, 129, 0.35);
            color: #065f46;
        }
        .alert-banner.error {
            background: rgba(239, 68, 68, 0.16);
            border-color: rgba(239, 68, 68, 0.35);
            color: #991b1b;
        }
        .alert-banner.warning {
            background: rgba(245, 158, 11, 0.18);
            border-color: rgba(245, 158, 11, 0.4);
            color: #92400e;
        }
        .stats-row {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            gap: 14px;
            margin-bottom: 22px;
        }
        .stat-box {
            padding: 16px 20px;
            border-radius: 20px;
        }
        .stat-box .stat-label {
            font-size: 0.78rem;
            font-weight: 600;
            opacity: 0.7;
            margin-bottom: 4px;
        }
        .stat-box .stat-val {
            font-size: 1.65rem;
            font-weight: 800;
            font-family: "Playfair Display", Georgia, serif;
            line-height: 1.1;
        }
        .admin-tabs {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
            margin-bottom: 18px;
        }
        .tab-group {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
        }
        .tab-link {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 10px 18px;
            border-radius: 999px;
            text-decoration: none;
            font-size: 0.88rem;
            font-weight: 700;
            color: var(--text-primary);
            background: rgba(255, 255, 255, 0.55);
            border: 1px solid rgba(255, 255, 255, 0.8);
            backdrop-filter: blur(14px);
            transition: all 0.22s ease;
        }
        .tab-link.active {
            background: #111;
            color: #fff;
            border-color: #111;
        }
        .tab-link svg {
            width: 16px;
            height: 16px;
        }
        .admin-toolbar {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }
        .admin-search {
            padding: 9px 16px;
            border-radius: 999px;
            border: 1px solid rgba(0, 0, 0, 0.14);
            background: rgba(255, 255, 255, 0.78);
            font-family: inherit;
            font-size: 0.86rem;
            outline: none;
            min-width: 210px;
        }
        .admin-panel {
            padding: 24px;
            border-radius: 28px;
        }
        .admin-panel:hover {
            transform: none;
        }
        .admin-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
            gap: 18px;
        }
        .admin-item-card {
            display: flex;
            flex-direction: column;
            gap: 12px;
            padding: 16px;
            border-radius: 20px;
            background: rgba(255, 255, 255, 0.72);
            border: 1px solid rgba(255, 255, 255, 0.9);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.05);
        }
        .admin-item-head {
            display: flex;
            gap: 14px;
            align-items: flex-start;
        }
        .admin-thumb {
            width: 68px;
            height: 92px;
            object-fit: cover;
            border-radius: 10px;
            flex-shrink: 0;
            background: rgba(0, 0, 0, 0.06);
        }
        .admin-thumb.square {
            width: 84px;
            height: 84px;
        }
        .admin-item-meta {
            flex: 1;
            min-width: 0;
        }
        .admin-item-meta h3 {
            font-size: 1rem;
            line-height: 1.25;
            margin-bottom: 3px;
            letter-spacing: -0.01em;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        .admin-item-sub {
            font-size: 0.8rem;
            opacity: 0.75;
            margin-bottom: 6px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .admin-item-desc {
            font-size: 0.82rem;
            line-height: 1.5;
            color: var(--text-secondary);
            display: -webkit-box;
            -webkit-line-clamp: 3;
            -webkit-box-orient: vertical;
            overflow: hidden;
            text-align: justify;
        }
        .admin-item-actions {
            margin-top: auto;
            padding-top: 10px;
            border-top: 1px solid rgba(0, 0, 0, 0.06);
            display: flex;
            justify-content: flex-end;
            gap: 8px;
        }
        .admin-item-actions .btn-pill {
            padding: 6px 12px;
            font-size: 0.78rem;
        }
        .login-wrap {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
        }
        .login-card {
            width: 100%;
            max-width: 420px;
            padding: 40px 32px;
            border-radius: 32px;
            text-align: center;
        }
        .login-card:hover {
            transform: none;
        }
        .login-card img {
            height: 44px;
            margin-bottom: 14px;
        }
        .login-card h1 {
            font-size: 2rem;
            margin-bottom: 6px;
        }
        .login-card p {
            font-size: 0.9rem;
            opacity: 0.75;
            margin-bottom: 24px;
        }
        .field {
            display: flex;
            flex-direction: column;
            gap: 6px;
            text-align: left;
            margin-bottom: 14px;
        }
        .field label {
            font-size: 0.82rem;
            font-weight: 700;
        }
        .field input[type="text"],
        .field input[type="password"],
        .field input[type="number"],
        .field input[type="url"],
        .field textarea {
            width: 100%;
            padding: 10px 14px;
            border-radius: 14px;
            border: 1px solid rgba(0, 0, 0, 0.14);
            background: rgba(255, 255, 255, 0.85);
            font-family: inherit;
            font-size: 0.9rem;
            outline: none;
            color: var(--text-primary);
        }
        .field textarea {
            min-height: 110px;
            resize: vertical;
            line-height: 1.5;
        }
        .field small {
            font-size: 0.75rem;
            opacity: 0.72;
        }
        .status-quick-group {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
        }
        .status-quick-btn {
            padding: 9px 10px;
            border-radius: 14px;
            border: 1px solid rgba(0, 0, 0, 0.12);
            background: rgba(255, 255, 255, 0.75);
            font-family: inherit;
            font-size: 0.78rem;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .status-quick-btn.active[data-status="Unread"] {
            background: rgba(254, 215, 170, 0.95);
            border-color: #f97316;
            color: #9a3412;
        }
        .status-quick-btn.active[data-status="Reading"] {
            background: rgba(233, 213, 255, 0.95);
            border-color: #9333ea;
            color: #581c87;
        }
        .status-quick-btn.active[data-status="Completed"] {
            background: rgba(186, 230, 253, 0.95);
            border-color: #0284c7;
            color: #0c4a6e;
        }
        .progress-preview-box {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 10px 14px;
            border-radius: 14px;
            background: rgba(255, 255, 255, 0.65);
            border: 1px solid rgba(0, 0, 0, 0.08);
            margin-top: 4px;
        }
        .modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(17, 17, 17, 0.45);
            backdrop-filter: blur(8px);
            display: none;
            align-items: center;
            justify-content: center;
            padding: 20px;
            z-index: 2000;
        }
        .modal-backdrop.open {
            display: flex;
        }
        .modal-card {
            width: 100%;
            max-width: 580px;
            max-height: 90vh;
            overflow-y: auto;
            padding: 28px;
            border-radius: 28px;
            background: rgba(255, 255, 255, 0.94);
            border: 1px solid #fff;
            box-shadow: 0 24px 64px rgba(0, 0, 0, 0.2);
        }
        .modal-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 18px;
        }
        .modal-head h2 {
            font-size: 1.5rem;
            margin: 0;
        }
        .modal-footer {
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 18px;
        }
        .img-preview-row {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-top: 6px;
        }
        .img-preview-row img {
            width: 60px;
            height: 60px;
            object-fit: cover;
            border-radius: 10px;
            border: 1px solid rgba(0, 0, 0, 0.1);
            background: rgba(0, 0, 0, 0.04);
        }
        .sync-bar {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            margin-bottom: 18px;
        }
        @media (max-width: 640px) {
            .admin-shell { padding: 18px 14px 60px; }
            .admin-panel { padding: 14px; }
            .status-quick-group { grid-template-columns: 1fr; }
        }
    </style>
</head>
<body>
    <div class="blob-wrapper" id="blobWrapper">
        <div class="blob blob-1"></div>
        <div class="blob blob-2"></div>
        <div class="blob blob-3"></div>
    </div>

<?php if (!$isLoggedIn): ?>
    <div class="login-wrap">
        <div class="glass-card login-card">
            <img src="assets/logo-rhopalocera.png" alt="Rhopalocera">
            <h1>Admin Data</h1>
            <p>Masuk untuk mengelola Buku, Galeri, Blog, dan Permainan Rak Buku Cera.</p>

            <?php if ($flash): ?>
                <div class="alert-banner <?= e($flash['type']) ?>"><?= e($flash['text']) ?></div>
            <?php endif; ?>

            <form method="POST" action="admindata.php">
                <input type="hidden" name="action" value="login">
                <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                <div class="field">
                    <label for="username">Username</label>
                    <input type="text" id="username" name="username" required autocomplete="username" placeholder="admin">
                </div>
                <div class="field">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" required autocomplete="current-password" placeholder="Masukkan password">
                </div>
                <button type="submit" class="btn-pill primary" style="width: 100%; justify-content: center; margin-top: 8px; padding: 12px;">
                    <i data-feather="log-in"></i><span>Masuk Panel Admin</span>
                </button>
            </form>
            <a href="index.html" class="btn-pill" style="margin-top: 14px; width: 100%; justify-content: center;">
                <i data-feather="arrow-left"></i><span>Kembali ke Website</span>
            </a>
        </div>
    </div>
<?php else: ?>
    <div class="admin-shell">
        <header class="glass-card admin-topbar">
            <div class="admin-brand">
                <img src="assets/logo-rhopalocera.png" alt="Rhopalocera">
                <div>
                    <h1>Admin Data</h1>
                    <span>Halo, <?= e($_SESSION['cera_admin_user'] ?? 'Admin') ?> &bull; Kelola Konten Rak Buku Cera</span>
                </div>
            </div>
            <div class="admin-top-actions">
                <span class="mode-pill <?= $activeMode === 'mongodb' ? 'is-mongo' : 'is-json' ?>">
                    <i data-feather="database" style="width: 14px; height: 14px;"></i>
                    <?= $activeMode === 'mongodb' ? 'MongoDB Atlas Aktif' : 'Mode JSON (data.json)' ?>
                </span>
                <a href="index.html" target="_blank" class="btn-pill">
                    <i data-feather="external-link"></i><span>Lihat Web</span>
                </a>
                <form method="POST" action="admindata.php" style="margin: 0;">
                    <input type="hidden" name="action" value="logout">
                    <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                    <button type="submit" class="btn-pill danger">
                        <i data-feather="log-out"></i><span>Keluar</span>
                    </button>
                </form>
            </div>
        </header>

        <?php if ($mongoError): ?>
            <div class="alert-banner warning">
                <strong>Catatan MongoDB:</strong> <?= e($mongoError) ?>
            </div>
        <?php endif; ?>

        <?php if ($flash): ?>
            <div class="alert-banner <?= e($flash['type']) ?>"><?= e($flash['text']) ?></div>
        <?php endif; ?>

        <?php if ($activeMode === 'mongodb'): ?>
            <div class="sync-bar">
                <form method="POST" action="admindata.php?tab=<?= e($activeTab) ?>" onsubmit="return confirm('Data di MongoDB akan diganti dengan isi data/data.json saat ini. Lanjutkan?');">
                    <input type="hidden" name="action" value="sync_json_to_mongo">
                    <input type="hidden" name="tab" value="<?= e($activeTab) ?>">
                    <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                    <button type="submit" class="btn-pill">
                        <i data-feather="upload-cloud"></i><span>Impor data.json &rarr; MongoDB</span>
                    </button>
                </form>
                <form method="POST" action="admindata.php?tab=<?= e($activeTab) ?>">
                    <input type="hidden" name="action" value="sync_mongo_to_json">
                    <input type="hidden" name="tab" value="<?= e($activeTab) ?>">
                    <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                    <button type="submit" class="btn-pill">
                        <i data-feather="download-cloud"></i><span>Ekspor MongoDB &rarr; data.json</span>
                    </button>
                </form>
            </div>
        <?php endif; ?>

        <section class="stats-row">
            <div class="glass-card stat-box">
                <div class="stat-label">Total Buku</div>
                <div class="stat-val"><?= count($state['books']) ?></div>
            </div>
            <div class="glass-card stat-box">
                <div class="stat-label">Reading / Completed / Unread</div>
                <div class="stat-val" style="font-size: 1.25rem; padding-top: 6px;"><?= $countReading ?> / <?= $countCompleted ?> / <?= $countUnread ?></div>
            </div>
            <div class="glass-card stat-box">
                <div class="stat-label">Foto Galeri</div>
                <div class="stat-val"><?= count($state['gallery']) ?></div>
            </div>
            <div class="glass-card stat-box">
                <div class="stat-label">Blog</div>
                <div class="stat-val"><?= count($state['blog']) ?></div>
            </div>
            <div class="glass-card stat-box">
                <div class="stat-label">Permainan</div>
                <div class="stat-val"><?= count($state['games']) ?></div>
            </div>
        </section>

        <div class="admin-tabs">
            <nav class="tab-group">
                <a href="?tab=books" class="tab-link <?= $activeTab === 'books' ? 'active' : '' ?>">
                    <i data-feather="book-open"></i><span>Buku</span>
                </a>
                <a href="?tab=gallery" class="tab-link <?= $activeTab === 'gallery' ? 'active' : '' ?>">
                    <i data-feather="image"></i><span>Galeri</span>
                </a>
                <a href="?tab=blog" class="tab-link <?= $activeTab === 'blog' ? 'active' : '' ?>">
                    <i data-feather="file-text"></i><span>Blog</span>
                </a>
                <a href="?tab=games" class="tab-link <?= $activeTab === 'games' ? 'active' : '' ?>">
                    <i data-feather="play-circle"></i><span>Permainan</span>
                </a>
            </nav>

            <div class="admin-toolbar">
                <input type="search" id="adminSearch" class="admin-search" placeholder="Cari di tab ini...">
                <button type="button" class="btn-pill primary" id="openAddBtn">
                    <i data-feather="plus"></i>
                    <span>Tambah <?= $activeTab === 'books' ? 'Buku' : ($activeTab === 'gallery' ? 'Foto' : ($activeTab === 'blog' ? 'Blog' : 'Permainan')) ?></span>
                </button>
            </div>
        </div>

        <main class="glass-card admin-panel">
            <?php $items = $state[$activeTab] ?? []; ?>
            <?php if (empty($items)): ?>
                <p style="text-align: center; padding: 48px 0; opacity: 0.75;">Belum ada data pada kategori ini. Klik tombol Tambah di atas untuk mulai mengisi.</p>
            <?php else: ?>
                <div class="admin-grid" id="adminGrid">
                    <?php foreach ($items as $item): ?>
                        <?php
                            $jsonData = htmlspecialchars(json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ENT_QUOTES, 'UTF-8');
                            $thumb = $activeTab === 'books' ? ($item['cover'] ?? '') : ($item['image'] ?? '');
                            $searchBlob = strtolower(($item['title'] ?? '') . ' ' . ($item['author'] ?? '') . ' ' . ($item['status'] ?? '') . ' ' . ($item['sinopsis'] ?? '') . ' ' . ($item['senandika'] ?? '') . ' ' . ($item['excerpt'] ?? ''));
                        ?>
                        <article class="admin-item-card" data-search="<?= e($searchBlob) ?>">
                            <div class="admin-item-head">
                                <img src="<?= e($thumb) ?>" alt="<?= e($item['title'] ?? '') ?>" class="admin-thumb <?= $activeTab === 'books' ? '' : 'square' ?>" loading="lazy" onerror="this.src='https://via.placeholder.com/120x160?text=No+Img'">
                                <div class="admin-item-meta">
                                    <h3><?= e($item['title'] ?? '') ?></h3>
                                    <?php if ($activeTab === 'books'): ?>
                                        <div class="admin-item-sub"><?= e($item['author'] ?? '') ?></div>
                                        <?php
                                            $st = (string)($item['status'] ?? 'Unread');
                                            $stClass = strtolower($st) === 'completed' ? 'completed' : (strtolower($st) === 'reading' ? 'reading' : 'unread');
                                            $prog = (float)($item['progress'] ?? 0);
                                        ?>
                                        <div class="stack-status-row" style="margin-bottom: 4px;">
                                            <span class="book-status <?= e($stClass) ?>" style="margin-top: 0;"><?= e($st) ?></span>
                                            <span style="font-size: 0.76rem; font-weight: 600;"><?= e(format_progress($prog)) ?>%</span>
                                        </div>
                                        <div class="cr-progress-container" style="height: 6px;">
                                            <div class="cr-progress-fill" style="width: <?= e((string)$prog) ?>%;"></div>
                                        </div>
                                    <?php elseif ($activeTab === 'gallery'): ?>
                                        <div class="admin-item-sub"><?= e($item['image'] ?? '') ?></div>
                                    <?php else: ?>
                                        <div class="admin-item-sub"><?= e($item['link'] ?? '') ?></div>
                                    <?php endif; ?>
                                </div>
                            </div>

                            <div class="admin-item-desc">
                                <?php if ($activeTab === 'books'): ?>
                                    <?= e(strip_tags((string)($item['sinopsis'] ?? 'Belum ada sinopsis.'))) ?>
                                <?php elseif ($activeTab === 'gallery'): ?>
                                    <?= e(strip_tags((string)($item['senandika'] ?? 'Belum ada senandika.'))) ?>
                                <?php else: ?>
                                    <?= e(strip_tags((string)($item['excerpt'] ?? 'Belum ada deskripsi.'))) ?>
                                <?php endif; ?>
                            </div>

                            <div class="admin-item-actions">
                                <button type="button" class="btn-pill btn-edit" data-item="<?= $jsonData ?>">
                                    <i data-feather="edit-2"></i><span>Edit</span>
                                </button>
                                <form method="POST" action="admindata.php?tab=<?= e($activeTab) ?>" style="margin: 0;" onsubmit="return confirm('Hapus data ini secara permanen?');">
                                    <input type="hidden" name="action" value="delete_item">
                                    <input type="hidden" name="tab" value="<?= e($activeTab) ?>">
                                    <input type="hidden" name="item_id" value="<?= e((string)($item['id'] ?? '')) ?>">
                                    <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                                    <button type="submit" class="btn-pill danger">
                                        <i data-feather="trash-2"></i><span>Hapus</span>
                                    </button>
                                </form>
                            </div>
                        </article>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </main>
    </div>

    <!-- Modal Tambah / Edit -->
    <div class="modal-backdrop" id="itemModal" role="dialog" aria-modal="true">
        <div class="modal-card">
            <div class="modal-head">
                <h2 id="modalTitle">Tambah Data</h2>
                <button type="button" class="btn-pill" id="closeModalBtn" style="padding: 6px 10px;">
                    <i data-feather="x"></i>
                </button>
            </div>

            <form method="POST" action="admindata.php?tab=<?= e($activeTab) ?>" enctype="multipart/form-data" id="itemForm">
                <input type="hidden" name="action" value="save_item">
                <input type="hidden" name="tab" value="<?= e($activeTab) ?>">
                <input type="hidden" name="item_id" id="itemId" value="">
                <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">

                <div class="field">
                    <label for="fieldTitle">Judul *</label>
                    <input type="text" id="fieldTitle" name="title" required placeholder="Masukkan judul...">
                </div>

                <?php if ($activeTab === 'books'): ?>
                    <div class="field">
                        <label for="fieldAuthor">Penulis</label>
                        <input type="text" id="fieldAuthor" name="author" placeholder="Nama penulis">
                    </div>

                    <div class="field">
                        <label>Status Baca (terhubung otomatis dengan progress)</label>
                        <div class="status-quick-group">
                            <button type="button" class="status-quick-btn active" data-status="Unread">Belum Dibaca &rarr; Unread</button>
                            <button type="button" class="status-quick-btn" data-status="Reading">Sedang Dibaca &rarr; Reading</button>
                            <button type="button" class="status-quick-btn" data-status="Completed">Sudah Dibaca &rarr; Completed</button>
                        </div>
                    </div>

                    <div class="field">
                        <label for="fieldProgress">Progress Baca (%)</label>
                        <input type="number" id="fieldProgress" name="progress" min="0" max="100" step="0.1" value="0">
                        <div class="progress-preview-box">
                            <span style="font-size: 0.82rem; font-weight: 600;">Status Otomatis:</span>
                            <span class="book-status unread" id="autoStatusBadge" style="margin-top: 0;">Unread</span>
                        </div>
                        <small>0% = Unread &bull; 1–99% = Reading &bull; 100% = Completed</small>
                    </div>
                <?php endif; ?>

                <div class="field">
                    <label for="fieldImageUrl">Path / URL <?= $activeTab === 'books' ? 'Sampul Buku' : 'Gambar' ?></label>
                    <input type="text" id="fieldImageUrl" name="image_url" placeholder="cth: assets/books/judul.jpg atau https://...">
                    <label for="fieldImageFile" style="margin-top: 6px;">Atau Upload Gambar Baru (JPG/PNG/WEBP/GIF, maks. 5 MB)</label>
                    <input type="file" id="fieldImageFile" name="image_file" accept="image/*">
                    <div class="img-preview-row">
                        <img id="imgPreview" src="https://via.placeholder.com/100x100?text=Preview" alt="Preview">
                        <small>Jika kamu mengunggah file baru, file otomatis disimpan ke folder <code><?= e($config['upload_dirs'][$activeTab] ?? 'assets/uploads') ?></code>.</small>
                    </div>
                </div>

                <?php if ($activeTab === 'books'): ?>
                    <div class="field">
                        <label for="fieldSinopsis">Sinopsis</label>
                        <textarea id="fieldSinopsis" name="sinopsis" placeholder="Tulis sinopsis buku (mendukung paragraf / tag HTML sederhana seperti &lt;br&gt; dan &lt;b&gt;)..."></textarea>
                    </div>
                <?php elseif ($activeTab === 'gallery'): ?>
                    <div class="field">
                        <label for="fieldSenandika">Senandika</label>
                        <textarea id="fieldSenandika" name="senandika" placeholder="Tulis senandika / cerita di balik foto..."></textarea>
                    </div>
                <?php else: ?>
                    <div class="field">
                        <label for="fieldExcerpt">Deskripsi / Ringkasan</label>
                        <textarea id="fieldExcerpt" name="excerpt" placeholder="Tulis deskripsi singkat..."></textarea>
                    </div>
                    <div class="field">
                        <label for="fieldLink">Link Tujuan</label>
                        <input type="text" id="fieldLink" name="link" placeholder="<?= $activeTab === 'blog' ? 'cth: blog/judul-artikel.html' : 'cth: games/nama_game.html atau https://...' ?>">
                    </div>
                <?php endif; ?>

                <div class="modal-footer">
                    <button type="button" class="btn-pill" id="cancelModalBtn">Batal</button>
                    <button type="submit" class="btn-pill primary">
                        <i data-feather="save"></i><span>Simpan Data</span>
                    </button>
                </div>
            </form>
        </div>
    </div>

    <script>
        feather.replace();

        const activeTab = <?= json_encode($activeTab) ?>;
        const modal = document.getElementById('itemModal');
        const modalTitle = document.getElementById('modalTitle');
        const openAddBtn = document.getElementById('openAddBtn');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const cancelModalBtn = document.getElementById('cancelModalBtn');
        const form = document.getElementById('itemForm');
        const itemIdInput = document.getElementById('itemId');
        const titleInput = document.getElementById('fieldTitle');
        const imageUrlInput = document.getElementById('fieldImageUrl');
        const imageFileInput = document.getElementById('fieldImageFile');
        const imgPreview = document.getElementById('imgPreview');

        // Auto status untuk tab Buku
        const progressInput = document.getElementById('fieldProgress');
        const statusBadge = document.getElementById('autoStatusBadge');
        const statusBtns = Array.from(document.querySelectorAll('.status-quick-btn'));

        const computeStatus = (val) => {
            const p = parseFloat(val);
            if (isNaN(p) || p <= 0) return 'Unread';
            if (p >= 100) return 'Completed';
            return 'Reading';
        };

        const syncStatusUI = () => {
            if (!progressInput || !statusBadge) return;
            const st = computeStatus(progressInput.value);
            statusBadge.textContent = st;
            statusBadge.className = 'book-status ' + st.toLowerCase();
            statusBtns.forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.status === st);
            });
        };

        if (progressInput) {
            progressInput.addEventListener('input', syncStatusUI);
            statusBtns.forEach((btn) => {
                btn.addEventListener('click', () => {
                    const target = btn.dataset.status;
                    if (target === 'Unread') {
                        progressInput.value = '0';
                    } else if (target === 'Completed') {
                        progressInput.value = '100';
                    } else {
                        const cur = parseFloat(progressInput.value);
                        if (isNaN(cur) || cur <= 0 || cur >= 100) {
                            progressInput.value = '50';
                        }
                    }
                    syncStatusUI();
                });
            });
        }

        const openModal = (item = null) => {
            form.reset();
            if (imageFileInput) imageFileInput.value = '';
            if (item) {
                modalTitle.textContent = 'Edit Data';
                itemIdInput.value = item.id || '';
                titleInput.value = item.title || '';
                const imgVal = activeTab === 'books' ? (item.cover || '') : (item.image || '');
                imageUrlInput.value = imgVal;
                imgPreview.src = imgVal || 'https://via.placeholder.com/100x100?text=Preview';

                if (activeTab === 'books') {
                    document.getElementById('fieldAuthor').value = item.author || '';
                    document.getElementById('fieldProgress').value = item.progress ?? 0;
                    document.getElementById('fieldSinopsis').value = item.sinopsis || '';
                    syncStatusUI();
                } else if (activeTab === 'gallery') {
                    document.getElementById('fieldSenandika').value = item.senandika || '';
                } else {
                    document.getElementById('fieldExcerpt').value = item.excerpt || '';
                    document.getElementById('fieldLink').value = item.link || '';
                }
            } else {
                modalTitle.textContent = 'Tambah Data Baru';
                itemIdInput.value = '';
                imgPreview.src = 'https://via.placeholder.com/100x100?text=Preview';
                if (activeTab === 'books') {
                    document.getElementById('fieldProgress').value = 0;
                    syncStatusUI();
                }
            }
            modal.classList.add('open');
            feather.replace();
        };

        const closeModal = () => modal.classList.remove('open');

        openAddBtn.addEventListener('click', () => openModal(null));
        closeModalBtn.addEventListener('click', closeModal);
        cancelModalBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        document.querySelectorAll('.btn-edit').forEach((btn) => {
            btn.addEventListener('click', () => {
                try {
                    const data = JSON.parse(btn.dataset.item);
                    openModal(data);
                } catch (err) {
                    console.error('Gagal membaca data item:', err);
                }
            });
        });

        imageUrlInput.addEventListener('input', () => {
            if (!imageFileInput.files.length) {
                imgPreview.src = imageUrlInput.value.trim() || 'https://via.placeholder.com/100x100?text=Preview';
            }
        });

        imageFileInput.addEventListener('change', () => {
            if (imageFileInput.files && imageFileInput.files[0]) {
                const reader = new FileReader();
                reader.onload = (ev) => { imgPreview.src = ev.target.result; };
                reader.readAsDataURL(imageFileInput.files[0]);
            }
        });

        // Pencarian cepat di dalam tab aktif
        const adminSearch = document.getElementById('adminSearch');
        const adminGrid = document.getElementById('adminGrid');
        if (adminSearch && adminGrid) {
            adminSearch.addEventListener('input', () => {
                const q = adminSearch.value.toLowerCase().trim();
                adminGrid.querySelectorAll('.admin-item-card').forEach((card) => {
                    const blob = card.dataset.search || '';
                    card.style.display = !q || blob.includes(q) ? '' : 'none';
                });
            });
        }
    </script>
<?php endif; ?>

    <!-- Animasi Kupu-Kupu 3D (Three.js + animated_butterfly.glb) -->
    <script type="importmap">
    {
        "imports": {
            "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
            "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
        }
    }
    </script>
    <script type="module" src="butterfly-cursor.js"></script>
</body>
</html>
