<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Whole documents edited as one: key = organisation_profile | closing_kit.
        Schema::create('content_documents', function (Blueprint $table) {
            $table->id();
            $table->string('key', 40)->unique();
            $table->json('document');
            $table->string('updated_by', 40)->nullable();
            $table->timestamps();
        });

        // Every uploaded image or document (Spaces public/ or private/ prefix).
        Schema::create('uploads', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('disk', 20);
            $table->string('path');
            $table->string('url', 500);
            $table->string('purpose', 30);
            $table->string('name');
            $table->string('mime', 100);
            $table->unsignedInteger('size_bytes');
            $table->string('visibility', 10);
            $table->string('owner_type', 20)->nullable();
            $table->string('owner_id', 40)->nullable();
            $table->string('application_id', 40)->nullable()->index();
            $table->string('ip', 45)->nullable();
            $table->timestamp('referenced_at')->nullable();
            $table->timestamps();
            $table->index('url');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('uploads');
        Schema::dropIfExists('content_documents');
    }
};
