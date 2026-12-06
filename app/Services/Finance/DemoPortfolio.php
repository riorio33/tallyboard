<?php

namespace App\Services\Finance;

/**
 * The fictional projects, people and cost centres behind the demo data.
 * Nothing here refers to a real organisation, project or person.
 */
final class DemoPortfolio
{
    private const PROJECTS = [
        [
            'number' => '410275',
            'title' => 'Harbourside Library',
            'start' => '2024-06',
            'jobs' => ['Structures', 'Mechanical & Electrical', 'Facades', 'Fire Engineering', 'Sustainability'],
        ],
        [
            'number' => '410338',
            'title' => 'Riverbend Transit Interchange',
            'start' => '2024-10',
            'jobs' => ['Civil & Highways', 'Structures', 'Rail Systems', 'Geotechnics'],
        ],
        [
            'number' => '410412',
            'title' => 'Northgate Science Campus',
            'start' => '2025-02',
            'jobs' => ['Structures', 'Building Services', 'Acoustics', 'Lighting Design', 'Digital Delivery', 'Vertical Transport'],
        ],
        [
            'number' => '410459',
            'title' => 'Ashdown Community Hospital',
            'start' => '2025-05',
            'jobs' => ['Structures', 'Mechanical', 'Electrical', 'Public Health', 'Fire Engineering'],
        ],
        [
            'number' => '410523',
            'title' => 'Meridian Tower Refurbishment',
            'start' => '2025-09',
            'jobs' => ['Structures', 'Facades', 'Building Services'],
        ],
        [
            'number' => '410587',
            'title' => 'Larkfield Primary School',
            'start' => '2025-11',
            'jobs' => ['Structures', 'Building Services', 'Sustainability', 'Acoustics'],
        ],
        [
            'number' => '410631',
            'title' => 'Kestrel Ridge Wind Farm',
            'start' => '2026-01',
            'jobs' => ['Civil & Access Roads', 'Electrical Infrastructure', 'Geotechnics', 'Environmental'],
        ],
        [
            'number' => '410694',
            'title' => 'Old Mill Residential Quarter',
            'start' => '2026-03',
            'jobs' => ['Structures', 'Building Services', 'Civil & Drainage', 'Fire Engineering', 'Sustainability'],
        ],
    ];

    private const STAFF_NAMES = [
        'Imogen Tarrow', 'Callum Ostrander', 'Priya Venkatesan', 'Tobias Lindqvist', 'Marisol Etxeberria',
        'Oluwaseun Adeyinka', 'Freya Halvorsen', 'Dmitri Kowalczyk', 'Anjali Ramaswamy', 'Leander Whitcombe',
        'Saoirse Brannigan', 'Kenji Morimoto', 'Elodie Vasseur', 'Rafael Quintanilla', 'Nadia Benhaddou',
        'Gethin Prothero', 'Ingrid Sorensen', 'Mateus Carvalheiro', 'Zainab Olawale', 'Hamish Dunwoody',
        'Chiara Lombardini', 'Yusuf Demirci', 'Beatrix Fennimore', 'Tomasz Wieczorek', 'Lakshmi Narayanan',
        'Corin Ashdown', 'Mirela Dragomir', 'Evander Nkemelu',
    ];

    private const CENTRES = [
        ['group' => 'BLD', 'centre' => '204', 'overhead' => 1.08],
        ['group' => 'INF', 'centre' => '318', 'overhead' => 1.02],
    ];

    /**
     * @return list<array{number: string, title: string, start: string, jobs: list<array{number: string, title: string}>}>
     */
    public static function projects(): array
    {
        return array_map(function (array $project) {
            $jobs = [['number' => $project['number'], 'title' => $project['title']]];

            foreach ($project['jobs'] as $index => $title) {
                $jobs[] = ['number' => $project['number'].'-'.str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT), 'title' => $title];
            }

            return ['number' => $project['number'], 'title' => $project['title'], 'start' => $project['start'], 'jobs' => $jobs];
        }, self::PROJECTS);
    }

    /**
     * @return array{number: string, title: string, start: string, jobs: list<array{number: string, title: string}>}|null
     */
    public static function find(string $projectNumber): ?array
    {
        foreach (self::projects() as $project) {
            if ($project['number'] === $projectNumber) {
                return $project;
            }
        }

        return null;
    }

    /**
     * @return list<array{ProjectNumber: string, Title: string}>
     */
    public static function summaries(): array
    {
        return array_map(
            fn (array $project) => ['ProjectNumber' => $project['number'], 'Title' => $project['title']],
            self::projects()
        );
    }

    /**
     * @return list<array{id: int, name: string, grade: int, group: string, centre: string, rate: float, overhead: float}>
     */
    public static function staff(): array
    {
        $staff = [];

        foreach (self::STAFF_NAMES as $index => $name) {
            $grade = 3 + ($index * 5) % 6;
            $centre = self::CENTRES[$index % count(self::CENTRES)];

            $staff[] = [
                'id' => 50001 + $index,
                'name' => $name,
                'grade' => $grade,
                'group' => $centre['group'],
                'centre' => $centre['centre'],
                'rate' => round(15 + $grade * 7.5 + self::unit("rate|$name") * 6, 2),
                'overhead' => round(0.95 + self::unit("overhead|$name") * 0.25, 2),
            ];
        }

        return $staff;
    }

    /**
     * @return list<array{group: string, centre: string, overhead: float}>
     */
    public static function centres(): array
    {
        return self::CENTRES;
    }

    public static function centreEmployeeRate(int $grade): float
    {
        return round(16 + $grade * 7.5, 2);
    }

    public static function centreAgencyRate(int $grade): float
    {
        return round(self::centreEmployeeRate($grade) * 1.35, 2);
    }

    /**
     * Stable pseudo-random number in [0, 1) derived from a key, so the same
     * project always produces the same figures.
     */
    public static function unit(string $key): float
    {
        return (crc32($key) % 100000) / 100000;
    }
}
