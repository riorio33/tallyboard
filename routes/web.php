<?php

use App\Http\Controllers\TallyboardController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/tallyboard');

Route::prefix('tallyboard')->as('tallyboard.')->middleware(['auth'])->controller(TallyboardController::class)->group(function () {

    // Search projects
    Route::get('/search', 'searchForProjects')->name('search');

    // Budget periods CRUD routes
    Route::get('/budget-periods/{code?}', 'getBudgetPeriods')->name('budget-periods.index');
    Route::post('/budget-periods', 'createBudgetPeriod')->name('budget-periods.store');
    Route::put('/budget-periods/{id}', 'updateBudgetPeriod')->name('budget-periods.update');
    Route::delete('/budget-periods/{id}', 'deleteBudgetPeriod')->name('budget-periods.destroy');

    // Job groupings CRUD routes
    Route::get('/job-groupings/{code?}', 'getJobGroupings')->name('job-groupings.index');
    Route::post('/job-groupings', 'createJobGrouping')->name('job-groupings.store');
    Route::put('/job-groupings/{id}', 'updateJobGrouping')->name('job-groupings.update');
    Route::delete('/job-groupings/{id}', 'deleteJobGrouping')->name('job-groupings.destroy');
    Route::post('/job-groupings/{id}/budget-reset', 'resetJobGroupingBudgets')->name('job-groupings.budgets.reset');

    // Dashboard, optionally for a project code
    Route::get('/{code?}', 'getBudgetPeriods')->name('index');
});
