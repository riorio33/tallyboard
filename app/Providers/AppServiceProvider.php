<?php

namespace App\Providers;

use App\Contracts\ProjectFinanceGateway;
use App\Services\Finance\DemoProjectFinanceGateway;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(ProjectFinanceGateway::class, DemoProjectFinanceGateway::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
