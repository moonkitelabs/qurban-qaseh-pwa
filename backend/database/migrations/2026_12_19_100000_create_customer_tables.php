<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Members of the public, upserted by POST /bookings and keyed by lower-cased email.
        Schema::create('customers', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('email')->unique();
            $table->string('name', 160);
            $table->string('phone', 20);
            $table->boolean('marketing_consent')->default(false);
            $table->timestamp('first_booking_at')->nullable();
            $table->timestamp('last_booking_at')->nullable();
            $table->timestamps();
        });

        // Participant names from paid bookings ("Pilih daripada nama lama").
        Schema::create('customer_saved_names', function (Blueprint $table) {
            $table->id();
            $table->string('customer_id', 40);
            $table->string('name', 160);
            $table->timestamps();
            $table->unique(['customer_id', 'name']);
            $table->foreign('customer_id')->references('id')->on('customers')->cascadeOnDelete();
        });

        // purpose: customer_login | status_lookup | admin_confirm. subject: email, or the booking ref for lookups.
        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('purpose', 30);
            $table->string('subject', 191);
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->string('booking_ref', 20)->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
            $table->index(['purpose', 'subject']);
        });

        // Failed OTP attempts per subject, for the 5-tries-then-15-minutes lockout.
        Schema::create('otp_lockouts', function (Blueprint $table) {
            $table->id();
            $table->string('purpose', 30);
            $table->string('subject', 191);
            $table->unsignedTinyInteger('failures')->default(0);
            $table->timestamp('window_started_at')->nullable();
            $table->timestamp('locked_until')->nullable();
            $table->timestamps();
            $table->unique(['purpose', 'subject']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('otp_lockouts');
        Schema::dropIfExists('otp_codes');
        Schema::dropIfExists('customer_saved_names');
        Schema::dropIfExists('customers');
    }
};
