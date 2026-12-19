<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Holder of `pelanggan` tokens ("Tempahan saya"): an email that passed the OTP, with or without bookings.
        Schema::create('customer_sessions', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('email')->unique();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_sessions');
    }
};
