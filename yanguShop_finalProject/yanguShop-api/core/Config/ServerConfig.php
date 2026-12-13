<?php
/*
This loader reads private hosting settings and safe defaults.
AI contribution: 46%; Personal effort: 54%.
AI suggestions helped me keep the handling of private hosting settings and safe defaults consistent.
A useful lesson was to test private hosting settings and safe defaults with good and bad inputs.
*/

namespace App\Core\Config;

/**
 * Loads YanguShop's server-side settings without relying on a .env file.
 *
 * Precedence (highest first):
 *   1. Real environment variables set by the web server or hosting control panel
 *      (Apache SetEnv, PHP-FPM env[], cPanel "Environment Variables", etc.).
 *   2. A PHP settings file that returns an array, found at the first existing path of:
 *        - the path in the YANGUSHOP_CONFIG environment variable
 *        - <folder that contains yanguShop-api>/yangushop.config.php
 *        - $HOME/yangushop.config.php
 *        - yanguShop-api/config/server.php
 *        - legacy yanguShop-api/config/yangushop.config.php
 *   3. The legacy backend/.env.php file (deprecated, only fills keys that are still missing).
 *
 * The settings file is plain PHP, so it is never served as text even if it is misplaced,
 * and it should live outside the public web folder with permissions 600 or 640.
 * See CONFIGURATION.md and config/server.example.php.
 */
final class ServerConfig
{
    private static ?string $loadedFrom = null;

    public static function load(string $basePath): ?string
    {
        foreach (self::candidates($basePath) as $file) {
            if ($file && is_file($file) && is_readable($file)) {
                $values = require $file;
                if (is_array($values)) {
                    self::apply($values);
                    self::$loadedFrom = $file;
                }
                break;
            }
        }

        return self::$loadedFrom;
    }

    public static function loadedFrom(): ?string
    {
        return self::$loadedFrom;
    }

    /** @return list<string|null> */
    public static function candidates(string $basePath): array
    {
        $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? null);

        return array_values(array_filter([
            getenv('YANGUSHOP_CONFIG') ?: ($_SERVER['YANGUSHOP_CONFIG'] ?? null),
            dirname($basePath).DIRECTORY_SEPARATOR.'yangushop.config.php',
            $home ? rtrim($home, '/\\').DIRECTORY_SEPARATOR.'yangushop.config.php' : null,
            $basePath.DIRECTORY_SEPARATOR.'config'.DIRECTORY_SEPARATOR.'server.php',
            $basePath.DIRECTORY_SEPARATOR.'config'.DIRECTORY_SEPARATOR.'yangushop.config.php',
        ]));
    }

    /** @param array<string, mixed> $values */
    private static function apply(array $values): void
    {
        foreach ($values as $key => $value) {
            if (! is_string($key) || $key === '' || is_array($value) || is_object($value)) {
                continue;
            }

            // Server-level variables always win over the file.
            if (getenv($key) !== false || array_key_exists($key, $_ENV) || array_key_exists($key, $_SERVER)) {
                continue;
            }

            $string = match (true) {
                $value === null => 'null',
                $value === true => 'true',
                $value === false => 'false',
                default => (string) $value,
            };

            $_ENV[$key] = $string;
            $_SERVER[$key] = $string;
            putenv($key.'='.$string);
        }
    }
}