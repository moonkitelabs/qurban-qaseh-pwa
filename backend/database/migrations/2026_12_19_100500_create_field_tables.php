<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media_items', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('animal_id', 40)->index();
            $table->string('type', 10);
            $table->string('label', 160);
            $table->string('path', 500);
            $table->string('mime', 100);
            $table->unsignedBigInteger('size_bytes');
            $table->string('thumbnail_path', 500)->nullable();
            $table->string('state', 20);
            $table->string('uploaded_by', 160);
            $table->string('uploaded_by_user_id', 40)->nullable();
            $table->timestamp('captured_at')->nullable();
            $table->timestamps();
            $table->foreign('animal_id')->references('id')->on('animals');
        });

        Schema::create('distribution_reports', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('client_uuid', 64)->unique();
            $table->string('programme_id', 40)->index();
            $table->string('location', 200);
            $table->date('date');
            $table->unsignedInteger('est_families');
            $table->unsignedInteger('meat_packs');
            $table->json('animal_tags');
            $table->json('photos');
            $table->string('submitted_by', 160);
            $table->string('submitted_by_user_id', 40)->nullable();
            $table->timestamp('submitted_at');
            $table->boolean('queued_offline')->default(false);
            $table->boolean('reviewed')->default(false);
            $table->timestamp('reviewed_at')->nullable();
            $table->string('reviewed_by', 40)->nullable();
            $table->timestamps();
            $table->foreign('programme_id')->references('id')->on('programmes');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('distribution_reports');
        Schema::dropIfExists('media_items');
    }
};
