<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('implementers', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('name', 160);
            $table->string('country', 80);
            $table->string('contact_name', 160);
            $table->string('contact_email');
            $table->string('contact_phone', 30);
            $table->timestamp('last_active_at')->nullable();
            $table->timestamps();
        });

        Schema::create('programmes', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('slug', 120)->unique();
            $table->string('title', 160);
            $table->string('country', 80);
            $table->string('region', 160)->default('');
            $table->text('description');
            $table->string('cover_label', 160)->default('');
            $table->string('cover_url', 500)->nullable();
            $table->json('highlights');
            $table->json('gallery');
            $table->string('partner_note', 300)->default('');
            $table->string('implementer_id', 40)->nullable()->index();
            $table->string('season', 10)->index();
            $table->date('slaughter_start');
            $table->date('slaughter_end');
            $table->timestamp('opens_at');
            $table->timestamp('closes_at');
            $table->unsignedInteger('cattle_quota')->default(0);
            $table->unsignedInteger('goat_quota')->default(0);
            $table->string('tag_prefix', 10);
            $table->unsignedInteger('local_cost_per_cow')->nullable();
            $table->string('local_currency', 10)->nullable();
            $table->string('status', 20)->index();
            $table->string('seo_title', 160)->default('');
            $table->string('seo_description', 300)->default('');
            $table->timestamps();
        });

        Schema::create('programme_implementer', function (Blueprint $table) {
            $table->string('programme_id', 40);
            $table->string('implementer_id', 40);
            $table->primary(['programme_id', 'implementer_id']);
            $table->foreign('programme_id')->references('id')->on('programmes')->cascadeOnDelete();
            $table->foreign('implementer_id')->references('id')->on('implementers')->cascadeOnDelete();
        });

        // Only offered packages exist (docs/api-contract.md §3.3 "Packages offered").
        Schema::create('packages', function (Blueprint $table) {
            $table->id();
            $table->string('programme_id', 40);
            $table->string('type', 20);
            $table->unsignedInteger('price_sen');
            $table->unsignedInteger('quota');
            $table->unsignedInteger('sold')->default(0);
            $table->unsignedInteger('held')->default(0);
            $table->timestamps();
            $table->unique(['programme_id', 'type']);
            $table->foreign('programme_id')->references('id')->on('programmes')->cascadeOnDelete();
        });

        Schema::create('animals', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('programme_id', 40);
            $table->string('tag', 20);
            $table->string('type', 10);
            $table->unsignedTinyInteger('shares_filled')->default(0);
            $table->string('status', 20)->index();
            $table->string('implementer_id', 40)->nullable()->index();
            $table->unsignedInteger('local_cost')->nullable();
            $table->date('slaughter_day')->nullable();
            $table->timestamps();
            $table->unique(['programme_id', 'tag']);
            $table->unique('tag');
            $table->foreign('programme_id')->references('id')->on('programmes');
        });

        // Tags of deleted animals: never issued again.
        Schema::create('retired_tags', function (Blueprint $table) {
            $table->id();
            $table->string('programme_id', 40);
            $table->string('tag', 20);
            $table->timestamps();
            $table->unique(['programme_id', 'tag']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retired_tags');
        Schema::dropIfExists('animals');
        Schema::dropIfExists('packages');
        Schema::dropIfExists('programme_implementer');
        Schema::dropIfExists('programmes');
        Schema::dropIfExists('implementers');
    }
};
