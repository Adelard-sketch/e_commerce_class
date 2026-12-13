<?php
/*
This provider connects shared app services and database migration setup.
AI contribution: 55%; Personal effort: 45%.
I used AI to identify where shared app services and database migration setup needs careful handling.
This work showed me why shared app services and database migration setup needs careful checks.
*/

namespace App\Core\Providers;

use App\Models\PersonalAccessToken;
use Illuminate\Database\Events\MigrationsEnded;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;
use LogicException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
    }

    public function boot(): void
    {
        Sanctum::usePersonalAccessTokenModel(PersonalAccessToken::class);

        if ($this->isMigrationCommand()) {
            $schema = DB::connection()->getSchemaBuilder();
            $hasLegacyMigrations = $schema->hasTable('fnl_migrations');
            $hasPrefixedMigrations = $schema->hasTable('fn_migrations');

            if ($hasLegacyMigrations && $hasPrefixedMigrations) {
                throw new LogicException('Both legacy and fn_-prefixed migration tables exist.');
            }

            if ($hasLegacyMigrations) {
                config(['database.migrations.table' => 'fnl_migrations']);
            }
        }

        Event::listen(MigrationsEnded::class, function (MigrationsEnded $event): void {
            if ($event->options['pretend'] ?? false) {
                return;
            }

            $schema = DB::connection($event->options['database'] ?? null)->getSchemaBuilder();

            if ($event->method === 'up' && $schema->hasTable('fnl_migrations') && ! $schema->hasTable('fn_migrations')) {
                $schema->rename('fnl_migrations', 'fn_migrations');
                config(['database.migrations.table' => 'fn_migrations']);
            }

            if (
                $event->method === 'down'
                && ($_SERVER['argv'][1] ?? '') !== 'migrate:refresh'
                && $schema->hasTable('fn_migrations')
                && ! $schema->hasTable('fnl_migrations')
            ) {
                $schema->rename('fn_migrations', 'fnl_migrations');
                config(['database.migrations.table' => 'fnl_migrations']);
            }
        });
    }

    private function isMigrationCommand(): bool
    {
        $command = $_SERVER['argv'][1] ?? '';

        return $this->app->runningInConsole() && str_starts_with($command, 'migrate');
    }
}