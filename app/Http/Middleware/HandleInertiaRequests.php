<?php

namespace App\Http\Middleware;

use App\Services\Finance\DemoPortfolio;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'sampleProjects' => fn () => DemoPortfolio::summaries(),
        ];
    }
}
