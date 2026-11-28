<?php

namespace App\Services\Menu;

/**
 * Pure calculation of the menu shown in the mobile "Menyu" tab, using the
 * same formulas as the PDF reports. Works on plain arrays: no DB access.
 */
class MenuBuilder
{
    private const WORKER_MEAL_TIME_ID = 3;

    public function build(array $groups, int $precision): array
    {
        $outGroups = [];
        // product_id => ['id','name','unit','sort','div','sum']
        $dayAcc = [];

        foreach ($groups as $group) {
            $children = (int) $group['children_count'];
            $workersCount = (int) $group['workers_count'];
            $items = $group['items'];

            $outGroups[] = [
                'age_range' => $group['age_range'],
                'menu_name' => $group['menu_name'],
                'children_count' => $children,
                'workers_count' => $workersCount,
                'meals' => $this->buildMeals($items, $children, $precision, $dayAcc),
                'workers' => $this->buildWorkers(
                    $items,
                    $group['worker_food_ids'] ?? [],
                    $workersCount,
                    $precision,
                    $dayAcc
                ),
            ];
        }

        return ['groups' => $outGroups, 'day_total' => $this->buildDayTotal($dayAcc, $precision)];
    }

    private function buildMeals(array $items, int $children, int $precision, array &$dayAcc): array
    {
        $meals = [];
        foreach ($items as $it) {
            $mid = (int) $it['meal_time_id'];
            $fid = (int) $it['food_id'];
            $meals[$mid]['id'] = $mid;
            $meals[$mid]['name'] = $it['meal_time_name'];
            $meals[$mid]['foods'][$fid]['id'] = $fid;
            $meals[$mid]['foods'][$fid]['name'] = $it['food_name'];
            $meals[$mid]['foods'][$fid]['rows'][] = $it;

            $this->accumulate($dayAcc, $it, (float) $it['weight'] * $children);
        }

        ksort($meals);
        $out = [];
        foreach ($meals as $meal) {
            ksort($meal['foods']);
            $foods = [];
            foreach ($meal['foods'] as $food) {
                $rows = $food['rows'];
                usort($rows, fn ($a, $b) => [$a['sort'], $a['product_id']] <=> [$b['sort'], $b['product_id']]);
                $products = [];
                foreach ($rows as $r) {
                    $products[] = [
                        'id' => (int) $r['product_id'],
                        'name' => $r['product_name'],
                        'unit' => $r['unit'],
                        'per_child' => $r['weight'],
                        'per_child_unit' => $this->perUnit($r),
                        'total' => $this->total($children * (float) $r['weight'], (float) $r['div'], $precision),
                    ];
                }
                $foods[] = ['id' => $food['id'], 'name' => $food['name'], 'products' => $products];
            }
            $out[] = ['id' => $meal['id'], 'name' => $meal['name'], 'foods' => $foods];
        }

        return $out;
    }

    private function buildWorkers(array $items, array $workerFoodIds, int $workersCount, int $precision, array &$dayAcc): ?array
    {
        if ($workersCount <= 0) {
            return null;
        }

        $foods = [];
        $byProduct = [];
        foreach ($items as $it) {
            if ((int) $it['meal_time_id'] !== self::WORKER_MEAL_TIME_ID
                || !in_array((int) $it['food_id'], array_map('intval', $workerFoodIds), true)) {
                continue;
            }
            $foods[(int) $it['food_id']] = ['id' => (int) $it['food_id'], 'name' => $it['food_name']];
            $pid = (int) $it['product_id'];
            if (!isset($byProduct[$pid])) {
                $byProduct[$pid] = $it;
                $byProduct[$pid]['weight'] = 0.0;
            }
            $byProduct[$pid]['weight'] += (float) $it['weight'];
        }

        if (!$byProduct) {
            return null;
        }

        ksort($foods);
        uasort($byProduct, fn ($a, $b) => [$a['sort'], $a['product_id']] <=> [$b['sort'], $b['product_id']]);

        $products = [];
        foreach ($byProduct as $pid => $r) {
            $this->accumulate($dayAcc, $r, $r['weight'] * $workersCount);
            $products[] = [
                'id' => $pid,
                'name' => $r['product_name'],
                'unit' => $r['unit'],
                'per_person' => $r['weight'],
                'per_child_unit' => $this->perUnit($r),
                'total' => $this->total($workersCount * $r['weight'], (float) $r['div'], $precision),
            ];
        }

        return ['foods' => array_values($foods), 'products' => $products];
    }

    private function buildDayTotal(array $dayAcc, int $precision): array
    {
        uasort($dayAcc, fn ($a, $b) => [$a['sort'], $a['id']] <=> [$b['sort'], $b['id']]);

        $out = [];
        foreach ($dayAcc as $p) {
            $out[] = [
                'id' => $p['id'],
                'name' => $p['name'],
                'unit' => $p['unit'],
                'total' => $this->total($p['sum'], $p['div'], $precision),
            ];
        }

        return $out;
    }

    private function accumulate(array &$dayAcc, array $row, float $amount): void
    {
        $pid = (int) $row['product_id'];
        if (!isset($dayAcc[$pid])) {
            $dayAcc[$pid] = [
                'id' => $pid,
                'name' => $row['product_name'],
                'unit' => $row['unit'],
                'sort' => $row['sort'],
                'div' => (float) $row['div'],
                'sum' => 0.0,
            ];
        }
        $dayAcc[$pid]['sum'] += $amount;
    }

    private function perUnit(array $row): string
    {
        return (float) $row['div'] === 1.0 ? $row['unit'] : 'g';
    }

    private function total(float $raw, float $div, int $precision): ?float
    {
        if ($div <= 0) {
            return null;
        }

        if ($precision === 3) {
            // The actual-menu PDF prints with printf("%01.3f"), which rounds the exact
            // binary value (13 * 0.5 / 1000 = 0.00649999... -> 0.006). Match it exactly.
            return (float) sprintf('%.3f', $raw / $div);
        }

        // The estimate PDF uses number_format(..., 2): pre-round to absorb binary float
        // error (e.g. 2.0249999999999999 -> 2.025) before half-away-from-zero rounding.
        return round(round($raw / $div, 10), $precision);
    }
}
