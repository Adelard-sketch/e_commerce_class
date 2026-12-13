<?php
/*
This route file sends requests to console behavior.
AI contribution: 38%; Personal effort: 62%.
I used AI to check edge cases around console behavior.
This file taught me why clear rules matter when working with console behavior.
*/

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

use App\Core\Config\ServerConfig;
use App\Models\User;
use App\Services\ExchangeRateService;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Str;

Artisan::command('rates:refresh', function (ExchangeRateService $rates) {
    if (config('currency.exchange_rates.source') !== 'open_er_api') {
        $this->warn('EXCHANGE_RATE_SOURCE is "manual": admins set the rate in the dashboard. Nothing fetched.');

        return 0;
    }
    try {
        $row = $rates->refreshFromProvider();
        $this->info("USD→CDF = {$row->rate} ({$row->source})");
    } catch (Throwable $e) {
        $this->error($e->getMessage());

        return 1;
    }

    return 0;
})->purpose('Fetch the latest USD→CDF exchange rate from the configured provider');

// Runs only if the server has a cron entry for "php artisan schedule:run" (see CONFIGURATION.md).
Schedule::command('rates:refresh')->everySixHours()->withoutOverlapping();

Artisan::command('config:where', function () {
    $file = ServerConfig::loadedFrom();
    $this->line($file ? "Settings file in use: {$file}" : 'No settings file found; using server environment variables only.');
    $this->line('Paths checked, in order:');
    foreach (ServerConfig::candidates(base_path()) as $path) {
        $this->line('  - '.$path.(is_file($path) ? '  (exists)' : ''));
    }
    $this->line('Database: '.config('database.default').' / mail: '.config('mail.default').' / broadcasting: '.config('broadcasting.default'));
})->purpose('Show which YanguShop settings file is loaded (never prints secret values)');

Artisan::command('config:from-legacy-env {target? : Where to write the new settings file}', function (?string $target = null) {
    $source = base_path('.env.php');
    if (! is_file($source)) {
        $this->error('No backend/.env.php to convert.');

        return 1;
    }
    $target ??= dirname(base_path()).DIRECTORY_SEPARATOR.'yangushop.config.php';
    if (is_file($target)) {
        $this->error("{$target} already exists; not overwriting it.");

        return 1;
    }
    $values = \Dotenv\Dotenv::parse((string) file_get_contents($source));
    unset($values['VITE_APP_NAME']);
    $php = "<?php\n\n// YanguShop server settings (converted from .env.php on ".date('Y-m-d').").\n// Keep this file outside the public web folder with permissions 600.\n\nreturn ".var_export($values, true).";\n";
    file_put_contents($target, $php);
    @chmod($target, 0600);
    $this->info("Wrote {$target} (".count($values).' settings, permissions 600). Check it, then delete backend/.env.php.');

    return 0;
})->purpose('Convert the old backend/.env.php into a yangushop.config.php settings file');

Artisan::command('admin:create {email : Administrator email} {name=YanguShop Admin : Administrator name}', function (string $email, string $name) {
    $email = Str::lower(trim($email));

    if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $this->error('Enter a valid email address.');

        return 1;
    }

    $password = $this->secret('Administrator password');
    if (! is_string($password) || Str::length(trim($password)) < 6) {
        $this->error('The administrator password must contain at least 6 characters.');

        return 1;
    }

    $user = User::query()->where('email', $email)->first();
    $attributes = [
        'name' => trim($name),
        'password' => $password,
        'role' => 'admin',
        'is_active' => true,
        'is_verified' => true,
        'email_verified' => true,
        'email_verified_at' => now(),
        'verification_code' => null,
        'verification_expires' => null,
    ];

    if ($user) {
        $user->forceFill($attributes)->save();
        $this->info("Updated existing administrator: {$email}");
    } else {
        User::query()->create([
            'email' => $email,
            ...$attributes,
        ]);
        $this->info("Created administrator: {$email}");
    }

    $this->warn('Use the login page to receive the email login code.');

    return 0;
})->purpose('Create or update a verified YanguShop administrator');

// php artisan auth:code someone@example.com
// Prints a fresh 10-minute login code when the e-mail could not be delivered (for example when
// the server blocks SMTP). Run it over SSH, then type the code on the login page.
Artisan::command('auth:code {email : Account email}', function (string $email) {
    $user = User::query()->where('email', Str::lower(trim($email)))->first();
    if (! $user) {
        $this->error('No account uses this email address.');

        return 1;
    }

    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $user->forceFill(['login_code' => $code, 'login_expires' => now()->addMinutes(10)])->save();
    $this->info("Login code for {$user->email}: {$code} (valid for 10 minutes)");

    return 0;
})->purpose('Print a one-time login code for an account whose e-mail did not arrive');
// php artisan media:check [--fix]: can this server save and show uploaded pictures?
// Added with Claude (Anthropic AI) on 13 December 2026, with the ImageStore service.
// Pictures are saved in the database (table fn_media); the storage folder is only a backup.
Artisan::command('media:check {--fix : Create the pictures table and the backup folders}', function () {
    $disk = \Illuminate\Support\Facades\Storage::disk('public');
    if ($this->option('fix')) {
        try {
            \App\Services\ImageStore::ensureTable();
            $this->info('Pictures table fn_media is ready.');
        } catch (\Throwable $e) {
            $this->error('Could not create the pictures table: '.$e->getMessage());
        }
        foreach (array_merge([''], \App\Services\ImageStore::FOLDERS) as $folder) {
            $dir = $disk->path($folder);
            if (! is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
        }
        $this->info('Backup picture folders created where missing.');
    }

    $r = \App\Services\ImageStore::diagnose(true, true);
    $yes = static fn (?bool $v): string => $v === null ? '-' : ($v ? 'yes' : 'NO');
    $this->line('Command runs as: '.$r['runsAs']);
    $this->line('Pictures are saved in the DATABASE (table fn_media), so folder permissions do not matter.');
    $this->line('  table ready: '.$yes($r['database']['table']).'   write test: '.$yes($r['database']['writeTest'])
        .'   pictures stored: '.($r['database']['pictures'] ?? '-'));
    if ($r['database']['error']) {
        $this->error('  database error: '.$r['database']['error']);
    }
    $this->line('Backup folder (used only if the database refuses a picture): '.$r['paths']['storage']
        .'  writable: '.$yes($r['diskBackup']['storage']['writable']));
    $this->line(sprintf(
        'PHP: file_uploads=%s upload_max_filesize=%s post_max_size=%s memory_limit=%s gd=%s exif=%s',
        $yes($r['php']['file_uploads']), $r['php']['upload_max_filesize'], $r['php']['post_max_size'],
        $r['php']['memory_limit'], $yes($r['php']['gd']), $yes($r['php']['exif'])
    ));

    foreach (\App\Services\ImageStore::audit() as $what => $rows) {
        if ($rows === null) {
            continue;
        }
        $this->line(sprintf('%s whose picture is lost (upload it again in the admin area): %d', $what, count($rows)));
        foreach (array_slice($rows, 0, 10) as $row) {
            $this->line('   - '.$row['name'].' ('.$row['id'].')');
        }
    }

    if ($r['ok']) {
        $this->info('OK: new pictures will be saved in the database and shown from /media/<id>.');

        return 0;
    }
    $this->error('Pictures cannot be saved in the database yet: see the database error above.');

    return 1;
})->purpose('Check (and with --fix, prepare) where uploaded pictures are saved');
