<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class BudgetPeriod extends Model
{

    use HasFactory;
    protected $table = 'budget_periods';

    protected $fillable = [
        'job_number',
        'project_number',
        'name',
        'start_date',
        'end_date',
        'currency',
        'budget_amount',
    ];

    public $timestamps = false;
}
