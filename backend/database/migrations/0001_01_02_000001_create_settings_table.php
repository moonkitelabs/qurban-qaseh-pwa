<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One row per settings group (commission, payment, contact, platform, organiser, branding).
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('group', 40)->unique();
            $table->json('value');
            $table->string('updated_by', 40)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
