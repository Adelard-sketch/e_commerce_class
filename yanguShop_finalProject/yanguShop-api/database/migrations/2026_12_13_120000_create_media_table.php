<?php
/*
This migration creates fn_media, the table that holds uploaded pictures.
AI contribution: 100%; Personal effort: 0%.
Written with Claude (Anthropic) on 13 December 2026: pictures are kept in the database so they work
whatever the folder permissions are on the server. ImageStore also creates this table on first use.
*/

use App\Services\ImageStore;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        ImageStore::ensureTable();
    }

    public function down(): void
    {
        Schema::dropIfExists(ImageStore::TABLE);
    }
};
