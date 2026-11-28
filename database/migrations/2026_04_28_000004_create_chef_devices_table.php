<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateChefDevicesTable extends Migration
{
    public function up(): void
    {
        Schema::create('chef_devices', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->enum('platform', ['android', 'ios']);
            $table->string('fcm_token');
            $table->string('device_model', 100)->nullable();
            $table->string('app_version', 20)->nullable();
            $table->dateTime('last_seen_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'fcm_token'], 'uniq_user_token');
            // SQLite index names are database-wide, and chef_attendances already uses idx_user_id.
            $table->index('user_id', Schema::getConnection()->getDriverName() === 'sqlite' ? 'idx_chef_devices_user_id' : 'idx_user_id');
            // FK constraint intentionally omitted (see chef_attendances note).
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chef_devices');
    }
}
