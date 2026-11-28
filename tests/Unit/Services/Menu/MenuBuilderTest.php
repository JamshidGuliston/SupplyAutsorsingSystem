<?php

namespace Tests\Unit\Services\Menu;

use App\Services\Menu\MenuBuilder;
use Tests\TestCase;

class MenuBuilderTest extends TestCase
{
    private function item(int $mt, string $mtn, int $f, string $fn, int $p, string $pn, string $unit, float $div, int $sort, float $w): array
    {
        return [
            'meal_time_id' => $mt, 'meal_time_name' => $mtn, 'food_id' => $f, 'food_name' => $fn,
            'product_id' => $p, 'product_name' => $pn, 'unit' => $unit, 'div' => $div, 'sort' => $sort, 'weight' => $w,
        ];
    }

    private function groupA(array $extraItems = [], int $workers = 6, array $workerFoods = [52, 999]): array
    {
        return [
            'age_range' => ['id' => 4, 'name' => '3-7 ёш'],
            'menu_name' => '5-кун',
            'children_count' => 45,
            'workers_count' => $workers,
            'worker_food_ids' => $workerFoods,
            'items' => array_merge([
                $this->item(1, 'Нонушта', 31, 'Сутли гуруч бўтқа', 9, 'Сут', 'л', 1000, 3, 150),
                $this->item(1, 'Нонушта', 31, 'Сутли гуруч бўтқа', 7, 'Гуруч', 'кг', 1000, 1, 25),
                $this->item(3, 'Тушлик', 52, 'Мастава', 11, 'Мол гўшти', 'кг', 1000, 2, 30),
                $this->item(3, 'Тушлик', 52, 'Мастава', 7, 'Гуруч', 'кг', 1000, 1, 20),
                $this->item(3, 'Тушлик', 50, 'Палов', 7, 'Гуруч', 'кг', 1000, 1, 45),
                $this->item(4, 'Полдник', 60, 'Тухум', 15, 'Тухум', 'дона', 1, 5, 1),
            ], $extraItems),
        ];
    }

    private function groupB(): array
    {
        return [
            'age_range' => ['id' => 5, 'name' => '1-3 ёш'],
            'menu_name' => '5-кун',
            'children_count' => 20,
            'workers_count' => 6,
            'worker_food_ids' => [],
            'items' => [$this->item(1, 'Нонушта', 31, 'Сутли гуруч бўтқа', 7, 'Гуруч', 'кг', 1000, 1, 15)],
        ];
    }

    private function food(array $result, int $group, int $mealId, int $foodId): array
    {
        foreach ($result['groups'][$group]['meals'] as $meal) {
            if ($meal['id'] === $mealId) {
                foreach ($meal['foods'] as $food) {
                    if ($food['id'] === $foodId) {
                        return $food;
                    }
                }
            }
        }
        $this->fail("food {$foodId} not found");
    }

    private function product(array $food, int $id): array
    {
        foreach ($food['products'] as $p) {
            if ($p['id'] === $id) {
                return $p;
            }
        }
        $this->fail("product {$id} not found");
    }

    public function test_structure_and_order(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA()], 2);
        $g = $r['groups'][0];
        $this->assertSame(['id' => 4, 'name' => '3-7 ёш'], $g['age_range']);
        $this->assertSame('5-кун', $g['menu_name']);
        $this->assertSame(45, $g['children_count']);
        $this->assertSame(6, $g['workers_count']);
        $this->assertSame([1, 3, 4], array_column($g['meals'], 'id'));
        $this->assertSame('Нонушта', $g['meals'][0]['name']);
        $this->assertSame([50, 52], array_column($g['meals'][1]['foods'], 'id'));
        $this->assertSame([7, 9], array_column($this->food($r, 0, 1, 31)['products'], 'id'));
    }

    public function test_dish_totals_precision_2(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA()], 2);
        $rice = $this->product($this->food($r, 0, 1, 31), 7);
        $this->assertEquals(25, $rice['per_child']);
        $this->assertSame('g', $rice['per_child_unit']);
        $this->assertSame('кг', $rice['unit']);
        $this->assertEquals(1.13, $rice['total']);
        $this->assertEquals(6.75, $this->product($this->food($r, 0, 1, 31), 9)['total']);
        $this->assertEquals(2.03, $this->product($this->food($r, 0, 3, 50), 7)['total']);
        $this->assertEquals(0.9, $this->product($this->food($r, 0, 3, 52), 7)['total']);
        $this->assertEquals(1.35, $this->product($this->food($r, 0, 3, 52), 11)['total']);
        $egg = $this->product($this->food($r, 0, 4, 60), 15);
        $this->assertSame('дона', $egg['per_child_unit']);
        $this->assertEquals(45.0, $egg['total']);
    }

    public function test_dish_totals_precision_3(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA()], 3);
        $this->assertEquals(1.125, $this->product($this->food($r, 0, 1, 31), 7)['total']);
        $this->assertEquals(2.025, $this->product($this->food($r, 0, 3, 50), 7)['total']);
    }

    public function test_workers_block(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA()], 2);
        $w = $r['groups'][0]['workers'];
        $this->assertSame([['id' => 52, 'name' => 'Мастава']], $w['foods']);
        $this->assertSame([7, 11], array_column($w['products'], 'id'));
        $this->assertEquals(20, $w['products'][0]['per_person']);
        $this->assertEquals(0.12, $w['products'][0]['total']);
        $this->assertEquals(30, $w['products'][1]['per_person']);
        $this->assertEquals(0.18, $w['products'][1]['total']);
        $this->assertSame('g', $w['products'][0]['per_child_unit']);
    }

    public function test_workers_null_when_no_workers(): void
    {
        $b = new MenuBuilder();
        $this->assertNull($b->build([$this->groupA([], 0)], 2)['groups'][0]['workers']);
        $this->assertNull($b->build([$this->groupA([], 6, [])], 2)['groups'][0]['workers']);
    }

    public function test_day_total(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA()], 2);
        $this->assertSame([7, 11, 9, 15], array_column($r['day_total'], 'id'));
        $this->assertEquals([4.17, 1.53, 6.75, 45.0], array_column($r['day_total'], 'total'));
    }

    public function test_two_groups_day_total_sums_both(): void
    {
        $r = (new MenuBuilder())->build([$this->groupA(), $this->groupB()], 2);
        $rice = $r['day_total'][0];
        $this->assertSame(7, $rice['id']);
        $this->assertEquals(4.47, $rice['total']);
        $this->assertNull($r['groups'][1]['workers']);
    }

    public function test_zero_div_gives_null_totals(): void
    {
        $extra = [$this->item(1, 'Нонушта', 31, 'Сутли гуруч бўтқа', 20, 'Туз', 'кг', 0, 9, 2)];
        $r = (new MenuBuilder())->build([$this->groupA($extra)], 2);
        $salt = $this->product($this->food($r, 0, 1, 31), 20);
        $this->assertNull($salt['total']);
        $this->assertEquals(2, $salt['per_child']);
        $row = array_values(array_filter($r['day_total'], fn ($x) => $x['id'] === 20))[0];
        $this->assertNull($row['total']);
        $this->assertEquals(4.17, array_values(array_filter($r['day_total'], fn ($x) => $x['id'] === 7))[0]['total']);
        $this->assertEquals(1.13, $this->product($this->food($r, 0, 1, 31), 7)['total']);
    }

    private function halfGramGroup(int $workers, array $workerFoods): array
    {
        return [
            'age_range' => ['id' => 4, 'name' => '3-7 ёш'],
            'menu_name' => '5-кун',
            'children_count' => 13,
            'workers_count' => $workers,
            'worker_food_ids' => $workerFoods,
            'items' => [$this->item(3, 'Тушлик', 52, 'Мастава', 30, 'Зира', 'кг', 1000, 1, 0.5)],
        ];
    }

    // Haqiqiy menyu PDF'i printf("%01.3f") bilan chiqaradi: 13 * 0.5 / 1000 = 0.0065
    // ikkilikda 0.00649999... bo'lgani uchun PDF 0.006 ko'rsatadi (round() 0.007 berardi).
    public function test_precision_3_matches_pdf_printf_rounding_for_dish_and_day_total(): void
    {
        $r = (new MenuBuilder())->build([$this->halfGramGroup(0, [])], 3);
        $this->assertSame(0.006, $this->product($this->food($r, 0, 3, 52), 30)['total']);
        $this->assertSame(0.006, $r['day_total'][0]['total']);
    }

    public function test_precision_3_matches_pdf_printf_rounding_for_workers(): void
    {
        $r = (new MenuBuilder())->build([$this->halfGramGroup(13, [52])], 3);
        $this->assertSame(0.006, $r['groups'][0]['workers']['products'][0]['total']);
    }

    // Taxminiy menyu PDF'i number_format(..., 2) — yarim yuqoriga yaxlitlash saqlanadi.
    public function test_precision_2_keeps_half_up_rounding(): void
    {
        $r = (new MenuBuilder())->build([$this->halfGramGroup(0, [])], 2);
        // 0.0065 -> 0.01
        $this->assertSame(0.01, $this->product($this->food($r, 0, 3, 52), 30)['total']);
    }
}
