<?php
/*
This controller sends uploaded pictures to the browser and reports whether the server can save them.
AI contribution: 100%; Personal effort: 0%.
Written with Claude (Anthropic) on 13 December 2026. Pictures saved in the database are sent from
/media/<id>; older pictures are read straight from storage/app/public, so they show even where the
public/storage shortcut (symbolic link) does not exist or is not allowed.
*/

namespace App\Controllers;

use App\Services\ImageStore;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;

final class MediaController extends Controller
{
    private const SAFE_HEADERS = [
        'X-Content-Type-Options' => 'nosniff',
        'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'Access-Control-Allow-Origin' => '*',
        'Cross-Origin-Resource-Policy' => 'cross-origin',
    ];

    /** GET /media/{id}: a picture saved in the database, or the "No picture yet" image. */
    public function picture(Request $request, string $id): Response
    {
        $id = strtolower((string) preg_replace('/\.[a-z0-9]{2,4}$/i', '', $id)); // "/media/<id>.jpg" also works
        if ($id === 'missing') {
            return $this->placeholder(200);
        }
        $row = ImageStore::find($id);
        if ($row === null) {
            return $this->placeholder(404);
        }

        $etag = '"'.$row->id.'"';
        $headers = self::SAFE_HEADERS + [
            'Content-Type' => (string) $row->mime,
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'ETag' => $etag,
        ];
        if (trim((string) $request->header('If-None-Match')) === $etag) {
            return response('', 304, $headers);
        }
        $bytes = base64_decode((string) $row->data, true);
        if ($bytes === false) {
            return $this->placeholder(404);
        }

        return response($bytes, 200, $headers + ['Content-Length' => (string) strlen($bytes)]);
    }

    /** GET /uploaded-storage/{path} and /storage/{path}: an older picture kept on disk, or 404. */
    public function show(string $path): BinaryFileResponse|Response
    {
        $path = str_replace('\\', '/', $path);
        // no empty path, no null byte, no absolute path, no hidden file and no ".." anywhere in it
        if ($path === '' || str_contains($path, "\0") || str_starts_with($path, '/') || preg_match('~(^|/)\.~', $path)) {
            abort(404);
        }
        $type = ImageStore::TYPES[strtolower(pathinfo($path, PATHINFO_EXTENSION))] ?? null;
        if ($type === null) {
            abort(404);
        }

        $disk = Storage::disk('public');
        $root = realpath($disk->path(''));
        $file = realpath($disk->path($path));
        if ($root === false || $file === false || ! str_starts_with($file, $root.DIRECTORY_SEPARATOR) || ! is_file($file) || ! is_readable($file)) {
            return $this->placeholder(404);
        }

        return response()->file($file, self::SAFE_HEADERS + [
            'Content-Type' => $type,
            'Cache-Control' => 'public, max-age=604800',
        ]);
    }

    /** GET /api/admin/media/health (admins): can this server save and show pictures? */
    public function health(): JsonResponse
    {
        $report = ImageStore::diagnose();
        $report['recordsWithoutPicture'] = array_map(
            static fn (?array $rows) => $rows === null ? null : ['count' => count($rows), 'first' => array_slice($rows, 0, 20)],
            ImageStore::audit()
        );

        return ApiResponse::success($report, $report['ok']
            ? 'Pictures can be saved (in the database) and shown'
            : 'Pictures cannot be saved: see the fields marked false and database.error');
    }

    private function placeholder(int $status): Response
    {
        return response(ImageStore::placeholderSvg(), $status, self::SAFE_HEADERS + [
            'Content-Type' => 'image/svg+xml',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }
}
