<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Ejen (registered organisations). An application is an agent with status `menunggu`;
        // `code` is the suggested code until approval sets the final one.
        Schema::create('agents', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('code', 12)->unique();
            $table->string('org_type', 20);
            $table->string('org_name', 200);
            $table->string('registration_no', 80);
            $table->string('state', 60);
            $table->unsignedInteger('est_members')->default(0);
            $table->string('contact_name', 160);
            $table->string('contact_position', 120);
            $table->string('contact_phone', 30);
            $table->string('contact_email');
            $table->string('bank_name', 80);
            $table->text('bank_account');
            $table->string('bank_account_last4', 4);
            $table->string('bank_account_holder', 160);
            $table->string('status', 20)->index();
            $table->unsignedSmallInteger('special_rate_bp')->nullable();
            $table->timestamp('applied_at');
            $table->timestamp('approved_at')->nullable();
            $table->string('approved_by', 160)->nullable();
            $table->text('rejection_reason')->nullable();
            $table->text('suspended_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('agent_documents', function (Blueprint $table) {
            $table->id();
            $table->string('agent_id', 40);
            $table->string('type', 30);
            $table->string('file_name');
            $table->string('upload_id', 40)->nullable();
            $table->string('path')->nullable();
            $table->string('status', 20)->default('dimuat_naik');
            $table->timestamps();
            $table->foreign('agent_id')->references('id')->on('agents')->cascadeOnDelete();
        });

        Schema::create('agent_bank_change_requests', function (Blueprint $table) {
            $table->id();
            $table->string('agent_id', 40);
            $table->string('bank_name', 80);
            $table->text('bank_account');
            $table->string('bank_account_holder', 160);
            $table->string('status', 20)->default('menunggu');
            $table->string('reviewed_by', 40)->nullable();
            $table->timestamps();
            $table->foreign('agent_id')->references('id')->on('agents')->cascadeOnDelete();
        });

        // Halaman ejen: published and draft content (AgentPageContent JSON).
        Schema::create('agent_pages', function (Blueprint $table) {
            $table->id();
            $table->string('agent_id', 40)->unique();
            $table->string('status', 20)->index();
            $table->json('published')->nullable();
            $table->json('draft')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->string('reviewed_by', 160)->nullable();
            $table->timestamps();
            $table->foreign('agent_id')->references('id')->on('agents')->cascadeOnDelete();
        });

        Schema::create('referral_links', function (Blueprint $table) {
            $table->string('id', 80)->primary();
            $table->string('agent_id', 40);
            $table->string('programme_id', 40)->nullable();
            $table->unsignedInteger('clicks')->default(0);
            $table->timestamps();
            $table->unique(['agent_id', 'programme_id']);
            $table->foreign('agent_id')->references('id')->on('agents')->cascadeOnDelete();
        });

        // No personal data: hashed IP and user agent only.
        Schema::create('referral_clicks', function (Blueprint $table) {
            $table->id();
            $table->string('agent_id', 40)->index();
            $table->string('programme_id', 40)->nullable();
            $table->string('ip_hash', 64)->nullable();
            $table->string('ua_hash', 64)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referral_clicks');
        Schema::dropIfExists('referral_links');
        Schema::dropIfExists('agent_pages');
        Schema::dropIfExists('agent_bank_change_requests');
        Schema::dropIfExists('agent_documents');
        Schema::dropIfExists('agents');
    }
};
