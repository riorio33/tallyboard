<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JobGrouping extends Model
{
    use HasFactory;

    protected $table = 'job_groupings';

    protected $fillable = [
        'group_name',
        'project_code',
        'job_numbers',
        'budget_mode',
    ];

    protected $casts = [
        'job_numbers' => 'array',
        'budget_mode' => 'string',
    ];
}
