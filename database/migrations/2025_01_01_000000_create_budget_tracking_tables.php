<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('budget_periods', function (Blueprint $table) {
            $table->id();
            $table->string('job_number')->index();
            $table->string('project_number', 20)->nullable()->index();
            $table->string('name')->nullable();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('currency', 3)->default('GBP');
            $table->decimal('budget_amount', 15, 2)->default(0);
        });

        Schema::create('job_groupings', function (Blueprint $table) {
            $table->id();
            $table->string('group_name');
            $table->string('project_code')->index();
            $table->json('job_numbers');
            $table->enum('budget_mode', ['aggregated', 'custom'])->default('aggregated');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_groupings');
        Schema::dropIfExists('budget_periods');
    }
};
