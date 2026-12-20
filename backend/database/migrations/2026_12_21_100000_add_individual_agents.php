<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Individuals can be ejen. Their MyKad number is kept encrypted (`id_number`) and never returned in full:
 * `registration_no` holds the masked form. `id_number_hash` (HMAC with APP_KEY) finds a second application
 * from the same person without decrypting every row. `rejected_at` and `documents_purged_at` drive the retention job
 * (`agents:prune-rejected`): a rejected application's documents and MyKad are deleted after 90 days.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('agents', function (Blueprint $table) {
            $table->text('id_number')->nullable()->after('registration_no');
            $table->string('id_number_hash', 64)->nullable()->index()->after('id_number');
            $table->timestamp('rejected_at')->nullable()->after('rejection_reason');
            $table->timestamp('documents_purged_at')->nullable()->after('rejected_at');
        });
    }

    public function down(): void
    {
        Schema::table('agents', function (Blueprint $table) {
            $table->dropIndex(['id_number_hash']);
            $table->dropColumn(['id_number', 'id_number_hash', 'rejected_at', 'documents_purged_at']);
        });
    }
};
