<?php

namespace Database\Factories;

use App\Models\BudgetPeriod;
use Illuminate\Database\Eloquent\Factories\Factory;

class BudgetPeriodFactory extends Factory
{
    protected $model = BudgetPeriod::class;

    public function definition(): array
    {
        $startDate = $this->faker->dateTimeBetween('-1 year', 'now');
        $endDate = $this->faker->dateTimeBetween($startDate, '+1 year');

        return [
            'job_number' => $this->faker->numerify('JN###'),
            'project_number' => $this->faker->numerify('PN###'),
            'name' => $this->faker->sentence(3),
            'start_date' => $startDate->format('Y-m-d'),
            'end_date' => $endDate->format('Y-m-d'),
            'currency' => 'GBP', // or use $this->faker->currencyCode
            'budget_amount' => $this->faker->randomFloat(2, 1000, 100000),
        ];
    }
}
