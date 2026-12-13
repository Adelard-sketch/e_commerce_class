<?php
/*
This error is raised when an uploaded picture cannot be saved, and answers the admin with the reason.
AI contribution: 100%; Personal effort: 0%.
Written with Claude (Anthropic) on 13 December 2026, with the ImageStore service.
*/

namespace App\Exceptions;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use RuntimeException;

final class ImageNotSaved extends RuntimeException
{
    public function __construct(string $reason)
    {
        parent::__construct('The picture was not saved: '.$reason.' Run "php artisan media:check --fix" on the server (see IMAGE-FIX.md).');
    }

    /** Laravel calls this to answer the request: a 500 with the reason, nothing saved. */
    public function render(): JsonResponse
    {
        return ApiResponse::error($this->getMessage(), 500);
    }

    /** Also written to the log, so the server owner sees it. */
    public function report(): bool
    {
        return false;
    }
}
