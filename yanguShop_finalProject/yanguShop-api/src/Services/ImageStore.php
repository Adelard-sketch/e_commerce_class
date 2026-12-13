<?php
/*
This service saves uploaded pictures (products, banners, apartments, category showcases) and checks
that the server is able to save and show them.
AI contribution: 100%; Personal effort: 0%.
Written with Claude (Anthropic) on 13 December 2026 to fix pictures that did not appear on the
university server. Pictures are now kept IN THE DATABASE (table fn_media) and sent by PHP from
/media/<id>, so they no longer depend on folder permissions, on which Linux user runs Apache, or on
the public/storage link. The storage folder is only used as a backup if the database refuses a picture.
*/

namespace App\Services;

use App\Exceptions\ImageNotSaved;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

final class ImageStore
{
    /** Kinds of pictures (also the folder names used by the backup copy on disk). */
    public const FOLDERS = ['products', 'banners', 'apartments', 'category-showcases'];

    /** Picture types that are saved and served. */
    public const TYPES = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
        'gif' => 'image/gif',
    ];

    /** Database table holding the pictures. */
    public const TABLE = 'fn_media';

    /** Address shown instead of a picture that is lost (a "No picture yet" image). */
    public const MISSING = '/media/missing';

    /** Pictures bigger than this (longest side, pixels) are made smaller before saving. */
    private const MAX_SIDE = 1600;

    /** Pictures heavier than this (bytes) are recompressed when PHP's GD library is available. */
    private const RECOMPRESS_ABOVE = 1_200_000;

    /** @var array<string, bool> media ids already looked up during this request */
    private static array $known = [];

    private static bool $tableReady = false;

    /**
     * Saves the picture and returns its address: "/media/<id>" (database) or, if the database
     * refuses it, "/storage/<folder>/<name>" (disk). Throws ImageNotSaved with a clear reason
     * instead of returning a broken address.
     */
    public static function save(UploadedFile $file, string $folder): string
    {
        if (! $file->isValid()) {
            throw new ImageNotSaved(self::uploadError($file));
        }
        $path = (string) $file->getRealPath();
        $bytes = $path !== '' ? @file_get_contents($path) : false;
        if (! is_string($bytes) || $bytes === '') {
            throw new ImageNotSaved('the uploaded picture could not be read on the server.');
        }
        $mime = self::sniff($bytes);
        if ($mime === null) {
            throw new ImageNotSaved('the file is not a JPG, PNG, WebP or GIF picture.');
        }
        [$bytes, $mime, $width, $height] = self::shrink($bytes, $mime, $path);

        $folder = in_array($folder, self::FOLDERS, true) ? $folder : 'products';
        $name = mb_substr((string) $file->getClientOriginalName(), 0, 200);

        try {
            return self::saveInDatabase($bytes, $mime, $folder, $name, $width, $height);
        } catch (\Throwable $databaseError) {
            report($databaseError);
        }

        try {
            return self::saveOnDisk($bytes, $mime, $folder);
        } catch (\Throwable $diskError) {
            report($diskError);
            throw new ImageNotSaved('neither the database nor the storage folder accepted it. Open /api/admin/media/health as an admin to see why.');
        }
    }

    /** Creates the pictures table when it is missing (so the fix works even before "migrate"). */
    public static function ensureTable(): void
    {
        if (self::$tableReady) {
            return;
        }
        if (! Schema::hasTable(self::TABLE)) {
            Schema::create(self::TABLE, static function (Blueprint $table): void {
                $table->string('id', 24)->primary();
                $table->string('folder', 40)->index();
                $table->string('mime', 40);
                $table->unsignedInteger('size');
                $table->unsignedInteger('width')->nullable();
                $table->unsignedInteger('height')->nullable();
                $table->string('original_name', 255)->nullable();
                $table->longText('data'); // base64 text: works the same in MySQL, MariaDB and SQLite
                $table->timestamp('created_at')->nullable();
            });
        }
        self::$tableReady = true;
    }

    /** One stored picture, or null. */
    public static function find(string $id): ?object
    {
        if (! preg_match('/^[a-f0-9]{24}$/', $id)) {
            return null;
        }
        try {
            self::ensureTable();

            return DB::table(self::TABLE)->where('id', $id)->first(['id', 'mime', 'size', 'data']) ?: null;
        } catch (\Throwable) {
            return null;
        }
    }

    /** Is the picture behind this address really there? */
    public static function exists(mixed $url): bool
    {
        if (! is_string($url) || trim($url) === '' || preg_match('~^/storage/?$~', $url) || $url === self::MISSING) {
            return false;
        }
        if (preg_match('~^/media/([a-f0-9]{24})$~', $url, $m)) {
            if (! array_key_exists($m[1], self::$known)) {
                try {
                    self::ensureTable();
                    self::$known[$m[1]] = DB::table(self::TABLE)->where('id', $m[1])->exists();
                } catch (\Throwable) {
                    self::$known[$m[1]] = false;
                }
            }

            return self::$known[$m[1]];
        }
        if (str_starts_with($url, '/storage/')) {
            try {
                return Storage::disk('public')->exists(substr($url, strlen('/storage/')));
            } catch (\Throwable) {
                return false;
            }
        }

        return true; // full web addresses and pictures bundled with the shop are not checked
    }

    /** The address to show: the picture itself, or the "No picture yet" image when it is lost. */
    public static function displayUrl(mixed $url): string
    {
        return self::exists($url) ? (string) $url : self::MISSING;
    }

    /** Gallery addresses whose pictures are really there (lost ones are left out). */
    public static function present(mixed $urls): array
    {
        return array_values(array_filter(is_array($urls) ? $urls : [], [self::class, 'exists']));
    }

    /** Deletes a picture saved by this service (database row or disk file). */
    public static function delete(mixed $url): void
    {
        if (! is_string($url)) {
            return;
        }
        try {
            if (preg_match('~^/media/([a-f0-9]{24})$~', $url, $m)) {
                self::ensureTable();
                DB::table(self::TABLE)->where('id', $m[1])->delete();
                unset(self::$known[$m[1]]);
            } elseif (preg_match('~^/storage/((?:'.implode('|', array_map('preg_quote', self::FOLDERS)).')/[^/]+)$~', $url, $m)) {
                Storage::disk('public')->delete($m[1]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** What went wrong with an upload that PHP refused, in words an admin can act on. */
    public static function uploadError(UploadedFile $file): string
    {
        return match ($file->getError()) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'the picture is larger than the server accepts (upload_max_filesize = '.ini_get('upload_max_filesize').'). Choose a smaller picture.',
            UPLOAD_ERR_PARTIAL => 'the picture was only partly received; try again.',
            UPLOAD_ERR_NO_TMP_DIR => 'PHP has no temporary folder for uploads on this server.',
            UPLOAD_ERR_CANT_WRITE => 'PHP could not write the upload to its temporary folder.',
            default => 'the upload did not arrive.',
        };
    }

    /**
     * Checks everything a picture needs on this server. $writeTest saves and removes a tiny test picture.
     * Paths are included only when $withPaths is true (command line), never in API answers.
     */
    public static function diagnose(bool $writeTest = true, bool $withPaths = false): array
    {
        $database = ['table' => false, 'writeTest' => null, 'pictures' => null, 'error' => null];
        try {
            self::ensureTable();
            $database['table'] = true;
            $database['pictures'] = DB::table(self::TABLE)->count();
            if ($writeTest) {
                $id = 'f'.bin2hex(random_bytes(11));
                DB::table(self::TABLE)->insert([
                    'id' => $id, 'folder' => 'products', 'mime' => 'image/gif', 'size' => 1,
                    'data' => base64_encode('test'), 'created_at' => now(),
                ]);
                $database['writeTest'] = DB::table(self::TABLE)->where('id', $id)->value('data') === base64_encode('test');
                DB::table(self::TABLE)->where('id', $id)->delete();
            }
        } catch (\Throwable $e) {
            $database['error'] = mb_substr($e->getMessage(), 0, 200);
            $database['writeTest'] = $writeTest ? false : null;
        }

        $disk = Storage::disk('public');
        $root = $disk->path('');
        $folders = [];
        foreach (self::FOLDERS as $folder) {
            $dir = $disk->path($folder);
            $folders[$folder] = ['exists' => is_dir($dir), 'writable' => is_dir($dir) && is_writable($dir)];
        }

        $report = [
            'runsAs' => self::user(),
            'database' => $database,
            'diskBackup' => [
                'storage' => ['exists' => is_dir($root), 'writable' => is_dir($root) && is_writable($root)],
                'folders' => $folders,
            ],
            'php' => [
                'file_uploads' => (bool) ini_get('file_uploads'),
                'upload_max_filesize' => (string) ini_get('upload_max_filesize'),
                'post_max_size' => (string) ini_get('post_max_size'),
                'max_file_uploads' => (int) ini_get('max_file_uploads'),
                'memory_limit' => (string) ini_get('memory_limit'),
                'fileinfo' => extension_loaded('fileinfo'),
                'gd' => extension_loaded('gd'),
                'exif' => function_exists('exif_read_data'),
            ],
            'uploadLimitOk' => self::bytes((string) ini_get('upload_max_filesize')) >= 4 * 1024 * 1024
                && self::bytes((string) ini_get('post_max_size')) >= 12 * 1024 * 1024,
        ];
        $report['ok'] = $database['table'] && $database['writeTest'] !== false && $report['php']['file_uploads'];
        if ($withPaths) {
            $report['paths'] = ['storage' => $root, 'publicFolder' => public_path()];
        }

        return $report;
    }

    /** Records whose picture address is empty or points at a picture that is not on the server. */
    public static function audit(int $limit = 2000): array
    {
        $out = [];
        $models = [
            'products' => [\App\Models\Product::class, 'image'],
            'banners' => [\App\Models\Banner::class, 'image'],
            'categoryShowcases' => [\App\Models\CategoryShowcase::class, 'image'],
            'apartments' => [\App\Models\Apartment::class, 'images'],
        ];
        foreach ($models as $key => [$model, $column]) {
            $rows = [];
            try {
                foreach ($model::query()->limit($limit)->get() as $row) {
                    $value = $row->{$column};
                    $bad = is_array($value)
                        ? ($value === [] || in_array(false, array_map([self::class, 'exists'], $value), true))
                        : ! self::exists($value);
                    if ($bad) {
                        $rows[] = ['id' => (string) $row->getKey(), 'name' => (string) ($row->name ?? $row->title ?? '')];
                    }
                }
            } catch (\Throwable) {
                $rows = null; // table not there on this install
            }
            $out[$key] = $rows;
        }

        return $out;
    }

    /** The "No picture yet" image (SVG). */
    public static function placeholderSvg(): string
    {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">'
            .'<rect width="800" height="600" fill="#EEF3F8"/>'
            .'<rect x="300" y="170" width="200" height="150" rx="14" fill="none" stroke="#94A3B8" stroke-width="10"/>'
            .'<circle cx="350" cy="220" r="18" fill="#94A3B8"/>'
            .'<path d="M310 310l60-60 40 40 40-50 40 70z" fill="#94A3B8"/>'
            .'<text x="400" y="390" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="700" fill="#053262">No picture yet</text>'
            .'<text x="400" y="432" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#475569">Upload it again in the admin area</text>'
            .'</svg>';
    }

    public static function bytes(string $value): int
    {
        $value = trim($value);
        $n = (int) $value;

        return match (strtolower(substr($value, -1))) {
            'g' => $n * 1024 ** 3,
            'm' => $n * 1024 ** 2,
            'k' => $n * 1024,
            default => $n,
        };
    }

    private static function saveInDatabase(string $bytes, string $mime, string $folder, string $name, ?int $width, ?int $height): string
    {
        self::ensureTable();
        $id = bin2hex(random_bytes(12));
        DB::table(self::TABLE)->insert([
            'id' => $id,
            'folder' => $folder,
            'mime' => $mime,
            'size' => strlen($bytes),
            'width' => $width,
            'height' => $height,
            'original_name' => $name !== '' ? $name : null,
            'data' => base64_encode($bytes),
            'created_at' => now(),
        ]);
        $saved = DB::table(self::TABLE)->where('id', $id)->value('size');
        if ((int) $saved !== strlen($bytes)) {
            throw new \RuntimeException('The picture row could not be read back from the database.');
        }
        self::$known[$id] = true;

        return '/media/'.$id;
    }

    private static function saveOnDisk(string $bytes, string $mime, string $folder): string
    {
        $disk = Storage::disk('public');
        $dir = $disk->path($folder);
        if (! is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $ext = array_search($mime, self::TYPES, true) ?: 'jpg';
        $path = $folder.'/'.bin2hex(random_bytes(16)).'.'.($ext === 'jpeg' ? 'jpg' : $ext);
        if (! $disk->put($path, $bytes) || ! $disk->exists($path)) {
            throw new \RuntimeException("The picture could not be written to storage/app/public/{$folder}.");
        }

        return '/storage/'.$path;
    }

    /** The real type of the picture, read from its content (not from its name). */
    private static function sniff(string $bytes): ?string
    {
        $info = @getimagesizefromstring($bytes);
        $mime = is_array($info) ? ($info['mime'] ?? null) : null;
        if ($mime === null && class_exists(\finfo::class)) {
            $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes) ?: null;
        }

        return in_array($mime, self::TYPES, true) ? $mime : null;
    }

    /**
     * Makes very large pictures smaller (longest side 1600 px) so they load fast and fit in the
     * database. Needs PHP's GD library; without it, or for GIFs, the picture is kept as it is.
     * Camera JPEGs are only re-encoded when their rotation can be read (EXIF), so they never turn sideways.
     *
     * @return array{0: string, 1: string, 2: ?int, 3: ?int}
     */
    private static function shrink(string $bytes, string $mime, string $path): array
    {
        $info = @getimagesizefromstring($bytes);
        $width = is_array($info) ? (int) $info[0] : null;
        $height = is_array($info) ? (int) $info[1] : null;
        $keep = [$bytes, $mime, $width ?: null, $height ?: null];

        if (! $width || ! $height || $mime === 'image/gif' || ! extension_loaded('gd') || ! function_exists('imagecreatefromstring')) {
            return $keep;
        }
        $tooBig = max($width, $height) > self::MAX_SIDE;
        if (! $tooBig && strlen($bytes) <= self::RECOMPRESS_ABOVE) {
            return $keep;
        }
        if ($mime === 'image/webp' && ! function_exists('imagewebp')) {
            return $keep;
        }

        $orientation = 1;
        if ($mime === 'image/jpeg') {
            if (! function_exists('exif_read_data')) {
                return $keep;
            }
            $exif = @exif_read_data($path);
            $orientation = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
        }

        $level = ob_get_level();
        try {
            $src = @imagecreatefromstring($bytes);
            if ($src === false) {
                return $keep;
            }
            $rotation = match ($orientation) { 3 => 180, 6 => -90, 8 => 90, default => 0 };
            if ($rotation !== 0) {
                $rotated = imagerotate($src, $rotation, 0);
                if ($rotated !== false) {
                    imagedestroy($src);
                    $src = $rotated;
                }
            }
            $sw = imagesx($src);
            $sh = imagesy($src);
            $scale = min(1, self::MAX_SIDE / max($sw, $sh));
            $nw = max(1, (int) round($sw * $scale));
            $nh = max(1, (int) round($sh * $scale));
            $dst = imagecreatetruecolor($nw, $nh);
            if ($mime === 'image/png' || $mime === 'image/webp') {
                imagealphablending($dst, false);
                imagesavealpha($dst, true);
                imagefilledrectangle($dst, 0, 0, $nw, $nh, imagecolorallocatealpha($dst, 0, 0, 0, 127));
            }
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $sw, $sh);

            ob_start();
            if ($mime === 'image/png') {
                imagepng($dst, null, 9);
            } elseif ($mime === 'image/webp') {
                imagewebp($dst, null, 82);
            } else {
                imagejpeg($dst, null, 82);
            }
            $out = (string) ob_get_clean();
            imagedestroy($src);
            imagedestroy($dst);
        } catch (\Throwable) {
            while (ob_get_level() > $level) {
                ob_end_clean();
            }

            return $keep;
        }

        if ($out === '' || strlen($out) >= strlen($bytes)) { // keep the original when it is already lighter
            return $keep;
        }

        return [$out, $mime, $nw, $nh];
    }

    private static function user(): string
    {
        if (function_exists('posix_geteuid') && function_exists('posix_getpwuid')) {
            $info = @posix_getpwuid(posix_geteuid());
            if (is_array($info) && isset($info['name'])) {
                return (string) $info['name'];
            }
        }

        return (string) (get_current_user() ?: 'unknown');
    }
}
