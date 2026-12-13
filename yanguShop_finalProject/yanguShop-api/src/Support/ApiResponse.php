<?php
/*
This helper formats consistent success and error responses.
AI contribution: 35%; Personal effort: 65%.
AI helped me make the purpose of consistent success and error responses clearer.
I learned to keep consistent success and error responses easy to test and maintain.
*/

namespace App\Support;

use Illuminate\Http\JsonResponse;

class ApiResponse
{
    public static function success(mixed $data, string $message, int $status = 200): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
            'statusCode' => $status,
            'timestamp' => now()->toISOString(),
        ], $status);
    }

    public static function error(string $message, int $status): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $message,
            'data' => null,
            'statusCode' => $status,
            'timestamp' => now()->toISOString(),
        ], $status);
    }
}