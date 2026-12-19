<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->string('ref', 20)->primary();
            $table->string('token', 16)->unique();
            $table->string('customer_id', 40)->index();
            $table->string('programme_id', 40)->index();
            $table->string('package_type', 20);
            $table->unsignedSmallInteger('quantity');
            $table->unsignedInteger('amount_sen');
            $table->string('payer_name', 160);
            $table->string('payer_email');
            $table->string('payer_phone', 20);
            $table->boolean('marketing_consent')->default(false);
            $table->string('source', 20);
            $table->string('agent_id', 40)->nullable()->index();
            $table->string('agent_code', 12)->nullable()->index();
            $table->string('payment_method', 20);
            $table->string('fpx_bank', 80)->nullable();
            $table->string('status', 20)->index();
            $table->timestamp('wakalah_accepted_at')->nullable();
            $table->timestamp('expires_at');
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('refunded_at')->nullable();
            $table->text('refund_reason')->nullable();
            $table->timestamps();
            $table->foreign('customer_id')->references('id')->on('customers');
            $table->foreign('programme_id')->references('id')->on('programmes');
        });

        // Unique (animal_id, share_no): the database refuses a share given twice.
        Schema::create('booking_participants', function (Blueprint $table) {
            $table->id();
            $table->string('booking_ref', 20);
            $table->unsignedSmallInteger('position');
            $table->string('name', 160);
            $table->string('animal_id', 40)->nullable();
            $table->unsignedTinyInteger('share_no')->nullable();
            $table->timestamps();
            $table->unique(['booking_ref', 'position']);
            $table->unique(['animal_id', 'share_no']);
            $table->foreign('booking_ref')->references('ref')->on('bookings')->cascadeOnDelete();
            $table->foreign('animal_id')->references('id')->on('animals');
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('booking_ref', 20)->index();
            $table->string('gateway', 20);
            $table->string('gateway_bill_id', 80)->nullable();
            $table->string('gateway_ref', 80)->nullable()->unique();
            $table->string('method', 20);
            $table->string('bank', 80)->nullable();
            $table->unsignedInteger('amount_sen');
            $table->string('status', 20)->index();
            $table->json('raw_payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->foreign('booking_ref')->references('ref')->on('bookings')->cascadeOnDelete();
        });

        Schema::create('webhook_events', function (Blueprint $table) {
            $table->id();
            $table->string('gateway', 20);
            $table->string('event_id', 120);
            $table->json('payload');
            $table->boolean('signature_valid');
            $table->timestamp('processed_at')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
            $table->unique(['gateway', 'event_id']);
        });

        Schema::create('status_events', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('subject_type', 10);
            $table->string('subject_id', 40);
            $table->string('status', 40);
            $table->text('note')->nullable();
            $table->string('actor', 160);
            $table->timestamp('at');
            $table->index(['subject_type', 'subject_id']);
        });

        Schema::create('commission_payouts', function (Blueprint $table) {
            $table->string('id', 20)->primary();
            $table->string('agent_id', 40)->index();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedInteger('amount_sen');
            $table->unsignedInteger('booking_count');
            $table->string('status', 20)->index();
            $table->timestamp('scheduled_for');
            $table->timestamp('paid_at')->nullable();
            $table->string('bank_ref', 80)->nullable();
            $table->timestamps();
            $table->foreign('agent_id')->references('id')->on('agents');
        });

        Schema::create('commissions', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('booking_ref', 20)->unique();
            $table->string('agent_id', 40)->index();
            $table->unsignedInteger('base_sen');
            $table->unsignedSmallInteger('rate_bp');
            $table->unsignedInteger('amount_sen');
            $table->string('status', 20)->index();
            $table->string('payout_id', 20)->nullable()->index();
            $table->timestamp('earned_at');
            $table->timestamps();
            $table->foreign('booking_ref')->references('ref')->on('bookings');
            $table->foreign('agent_id')->references('id')->on('agents');
        });

        Schema::create('sequences', function (Blueprint $table) {
            $table->string('name', 40)->primary();
            $table->unsignedInteger('value')->default(0);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sequences');
        Schema::dropIfExists('commissions');
        Schema::dropIfExists('commission_payouts');
        Schema::dropIfExists('status_events');
        Schema::dropIfExists('webhook_events');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('booking_participants');
        Schema::dropIfExists('bookings');
    }
};
