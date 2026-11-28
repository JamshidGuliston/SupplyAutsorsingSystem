<?php

namespace Tests\Feature\Api\V1\Chef;

use App\Constants\Roles;
use App\Models\Kindgarden;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\AddelkadirRoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MenuTest extends TestCase
{
    use RefreshDatabase;

    private const MENU = 5;
    private const AGE = 4;
    private const NOV = 11;
    private const DEC = 12;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(AddelkadirRoleSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow(null);
        parent::tearDown();
    }

    // ---------------------------------------------------------------- fixtures

    private function freezeAt(string $tashkent): void
    {
        Carbon::setTestNow(Carbon::parse($tashkent, 'Asia/Tashkent'));
    }

    private function chef(string $email = 'c@t.lo'): User
    {
        return User::create([
            'name' => 'Test Chef', 'email' => $email,
            'password' => bcrypt('x'), 'role_id' => Roles::CHEF,
        ]);
    }

    private function kindgarden(string $name, array $ageIds, ?User $chef = null): Kindgarden
    {
        $kg = Kindgarden::create(['region_id' => 1, 'kingar_password' => 'x', 'telegram_user_id' => 0,
            'worker_count' => 0, 'hide' => 0, 'worker_age_id' => 0, 'kingar_name' => $name,
            'lat' => 41.31, 'lng' => 69.27, 'geofence_radius' => 200,
        ]);
        if ($chef) {
            DB::table('user_kindgardens')->insert(['user_id' => $chef->id, 'kindgarden_id' => $kg->id]);
        }
        foreach ($ageIds as $ageId) {
            DB::table('age_range_kindgarden')->insert(['age_range_id' => $ageId, 'kindgarden_id' => $kg->id]);
        }
        return $kg;
    }

    private function product(int $id, string $name, int $sizeId, float $div, int $sort, int $hide = 1): void
    {
        DB::table('products')->insert([
            'id' => $id, 'product_name' => $name, 'size_name_id' => $sizeId, 'category_name_id' => 1,
            'norm_cat_id' => 1, 'product_image' => 'x', 'div' => $div, 'hide' => $hide, 'sort' => $sort,
        ]);
    }

    private function food(int $id, string $name, int $mealTimeId): void
    {
        DB::table('food')->insert([
            'id' => $id, 'food_name' => $name, 'food_cat_id' => 1, 'food_prepar_tech' => 'x',
            'food_image' => 'x', 'food_weight' => '0', 'meal_time_id' => $mealTimeId,
        ]);
    }

    private function titlemenu(int $id, string $name): void
    {
        DB::table('titlemenus')->insert(['id' => $id, 'menu_name' => $name, 'menu_season_id' => 1]);
    }

    /** Catalog: same numbers as MenuBuilderTest groupA. */
    private function catalog(): void
    {
        DB::table('age_ranges')->insert([
            ['id' => 4, 'age_name' => '3-7 ёш'],
            ['id' => 5, 'age_name' => '1-3 ёш'],
        ]);
        DB::table('sizes')->insert([
            ['id' => 1, 'size_name' => 'кг'],
            ['id' => 2, 'size_name' => 'л'],
            ['id' => 3, 'size_name' => 'дона'],
        ]);
        $this->product(7, 'Гуруч', 1, 1000, 1);
        $this->product(9, 'Сут', 2, 1000, 3);
        $this->product(11, 'Мол гўшти', 1, 1000, 2);
        $this->product(15, 'Тухум', 3, 1, 5);
        DB::table('meal_times')->insert([
            ['id' => 1, 'meal_time_name' => 'Нонушта'],
            ['id' => 3, 'meal_time_name' => 'Тушлик'],
            ['id' => 4, 'meal_time_name' => 'Полдник'],
        ]);
        $this->food(31, 'Сутли гуруч бўтқа', 1);
        $this->food(50, 'Палов', 3);
        $this->food(52, 'Мастава', 3);
        $this->food(60, 'Тухум', 4);
        $this->titlemenu(self::MENU, '5-кун');
        DB::table('years')->insert(['id' => 1, 'year_name' => '2026', 'year_active' => 1]);
        DB::table('months')->insert([
            ['id' => self::NOV, 'month_name' => 'Noyabr', 'month_en' => 'November', 'yearid' => '1', 'month_active' => 1],
            ['id' => self::DEC, 'month_name' => 'Dekabr', 'month_en' => 'December', 'yearid' => '1', 'month_active' => 0],
        ]);
    }

    /** [meal_time_id, food_id, product_id, weight] */
    private function rows(): array
    {
        return [
            [1, 31, 9, 150],
            [1, 31, 7, 25],
            [3, 52, 11, 30],
            [3, 52, 7, 20],
            [3, 50, 7, 45],
            [4, 60, 15, 1],
        ];
    }

    private function compositions(int $menuId = self::MENU, int $ageId = self::AGE, ?array $rows = null): void
    {
        foreach ($rows ?? $this->rows() as [$mt, $f, $p, $w]) {
            DB::table('menu_compositions')->insert([
                'title_menu_id' => $menuId, 'menu_meal_time_id' => $mt, 'menu_food_id' => $f,
                'product_name_id' => $p, 'age_range_id' => $ageId, 'weight' => $w, 'weight8' => $w,
            ]);
        }
    }

    private function activeMenus(int $dayId, int $menuId = self::MENU, int $ageId = self::AGE, ?array $rows = null): void
    {
        foreach ($rows ?? $this->rows() as [$mt, $f, $p, $w]) {
            DB::table('active_menus')->insert([
                'day_id' => $dayId, 'title_menu_id' => $menuId, 'menu_meal_time_id' => $mt, 'menu_food_id' => $f,
                'product_name_id' => $p, 'age_range_id' => $ageId, 'weight' => $w,
            ]);
        }
    }

    private function day(int $dayNumber, int $monthId = self::NOV, ?int $id = null): int
    {
        $row = ['day_number' => $dayNumber, 'month_id' => $monthId, 'year_id' => 1];
        if ($id !== null) {
            $row['id'] = $id;
        }
        return (int) DB::table('days')->insertGetId($row);
    }

    private function nextday(int $kgId, int $children = 45, int $workers = 6, int $ageId = self::AGE, int $menuId = self::MENU): void
    {
        DB::table('nextday_nambers')->insert([
            'kingar_name_id' => $kgId, 'king_age_name_id' => $ageId, 'kingar_children_number' => $children,
            'workers_count' => $workers, 'kingar_menu_id' => $menuId,
        ]);
    }

    private function numberChildren(int $dayId, int $kgId, int $children = 45, int $workers = 6, int $ageId = self::AGE, int $menuId = self::MENU): void
    {
        DB::table('number_childrens')->insert([
            'kingar_name_id' => $kgId, 'day_id' => $dayId, 'king_age_name_id' => $ageId,
            'kingar_children_number' => $children, 'workers_count' => $workers, 'kingar_menu_id' => $menuId,
        ]);
    }

    private function workerFood(int $dayId, int $foodId = 52, int $ageId = self::AGE, int $menuId = self::MENU): void
    {
        DB::table('titlemenu_foods')->insert([
            'day_id' => $dayId, 'worker_age_id' => $ageId, 'titlemenu_id' => $menuId, 'food_id' => $foodId,
        ]);
    }

    /** Chef + kindergarten (age 4) + catalog + estimate compositions. */
    private function setupChef(array $ageIds = [self::AGE]): array
    {
        $this->catalog();
        $chef = $this->chef();
        $kg = $this->kindgarden('Bog\'cha 1', $ageIds, $chef);
        $this->compositions();
        return [$chef, $kg];
    }

    private function getMenu(User $chef): array
    {
        Sanctum::actingAs($chef);
        $r = $this->getJson('/api/v1/chef/menu');
        $r->assertOk();
        return $r->json();
    }

    private function findFood(array $menuDay, int $mealId, int $foodId, int $group = 0): array
    {
        foreach ($menuDay['groups'][$group]['meals'] as $meal) {
            if ($meal['id'] === $mealId) {
                foreach ($meal['foods'] as $food) {
                    if ($food['id'] === $foodId) {
                        return $food;
                    }
                }
            }
        }
        $this->fail("food {$foodId} in meal {$mealId} not found");
    }

    private function findProduct(array $products, int $id): array
    {
        foreach ($products as $p) {
            if ($p['id'] === $id) {
                return $p;
            }
        }
        $this->fail("product {$id} not found");
    }

    /** All product ids anywhere in a menu day: dishes, workers, day total. */
    private function allProductIds(array $menuDay): array
    {
        $ids = array_column($menuDay['day_total'], 'id');
        foreach ($menuDay['groups'] as $g) {
            foreach ($g['meals'] as $meal) {
                foreach ($meal['foods'] as $food) {
                    $ids = array_merge($ids, array_column($food['products'], 'id'));
                }
            }
            if ($g['workers']) {
                $ids = array_merge($ids, array_column($g['workers']['products'], 'id'));
            }
        }
        return array_values(array_unique($ids));
    }

    private function allKeys(array $data): array
    {
        $keys = [];
        foreach ($data as $k => $v) {
            if (is_string($k)) {
                $keys[] = $k;
            }
            if (is_array($v)) {
                $keys = array_merge($keys, $this->allKeys($v));
            }
        }
        return $keys;
    }

    // ------------------------------------------------------------------- tests

    public function test_requires_auth(): void
    {
        $this->getJson('/api/v1/chef/menu')->assertStatus(401);
    }

    public function test_weekend_estimate_only(): void
    {
        $this->freezeAt('2026-11-28 14:39:00');
        [$chef, $kg] = $this->setupChef();
        $friday = $this->day(27);
        $this->workerFood($friday);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);

        $this->assertSame('2026-11-28', $j['today']);
        $this->assertSame(['id' => $kg->id, 'name' => 'Bog\'cha 1'], $j['kindgarden']);
        $this->assertFalse($j['hidden']);
        $this->assertNull($j['visible_from']);
        $this->assertFalse($j['day_opened']);
        $this->assertNull($j['actual']);

        $e = $j['estimate'];
        $this->assertSame('2026-11-30', $e['date']);
        $this->assertSame(2, $e['precision']);
        $this->assertCount(1, $e['groups']);
        $g = $e['groups'][0];
        $this->assertSame(['id' => 4, 'name' => '3-7 ёш'], $g['age_range']);
        $this->assertSame('5-кун', $g['menu_name']);
        $this->assertSame(45, $g['children_count']);
        $this->assertSame(6, $g['workers_count']);
        $this->assertSame([1, 3, 4], array_column($g['meals'], 'id'));
        $this->assertSame('Нонушта', $g['meals'][0]['name']);
        $this->assertSame([50, 52], array_column($g['meals'][1]['foods'], 'id'));

        $food31 = $this->findFood($e, 1, 31);
        $this->assertSame('Сутли гуруч бўтқа', $food31['name']);
        $this->assertSame([7, 9], array_column($food31['products'], 'id'));
        $rice = $this->findProduct($food31['products'], 7);
        $this->assertSame('Гуруч', $rice['name']);
        $this->assertSame('кг', $rice['unit']);
        $this->assertEquals(25, $rice['per_child']);
        $this->assertSame('g', $rice['per_child_unit']);
        $this->assertEquals(1.13, $rice['total']);
        $this->assertEquals(6.75, $this->findProduct($food31['products'], 9)['total']);
        $egg = $this->findProduct($this->findFood($e, 4, 60)['products'], 15);
        $this->assertSame('дона', $egg['per_child_unit']);
        $this->assertEquals(45, $egg['total']);

        $this->assertSame([['id' => 52, 'name' => 'Мастава']], $g['workers']['foods']);
        $wRice = $this->findProduct($g['workers']['products'], 7);
        $this->assertEquals(20, $wRice['per_person']);
        $this->assertEquals(0.12, $wRice['total']);

        $this->assertSame([7, 11, 9, 15], array_column($e['day_total'], 'id'));
        $this->assertEquals([4.17, 1.53, 6.75, 45], array_column($e['day_total'], 'total'));
        $this->assertSame('кг', $e['day_total'][0]['unit']);
    }

    public function test_workday_actual_and_estimate(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        $friday = $this->day(27);
        $monday = $this->day(30);
        $this->assertSame($friday + 1, $monday);
        // actual: number_childrens 45 + active_menus (milk 160 instead of composition's 150)
        $this->numberChildren($monday, $kg->id, 45, 6);
        $rows = $this->rows();
        $rows[0] = [1, 31, 9, 160];
        $this->activeMenus($monday, self::MENU, self::AGE, $rows);
        // actual worker foods live on today.id - 1; estimate worker foods on max(day.id) = today
        $this->workerFood($friday);
        // estimate: nextday 40 children
        $this->nextday($kg->id, 40, 6);

        $j = $this->getMenu($chef);

        $this->assertSame('2026-11-30', $j['today']);
        $this->assertFalse($j['hidden']);
        $this->assertTrue($j['day_opened']);

        $a = $j['actual'];
        $this->assertSame('2026-11-30', $a['date']);
        $this->assertSame(3, $a['precision']);
        $this->assertSame(45, $a['groups'][0]['children_count']);
        $this->assertSame('5-кун', $a['groups'][0]['menu_name']);
        $food31 = $this->findFood($a, 1, 31);
        $this->assertEquals(1.125, $this->findProduct($food31['products'], 7)['total']);
        $this->assertEquals(7.2, $this->findProduct($food31['products'], 9)['total']);
        $this->assertEquals(2.025, $this->findProduct($this->findFood($a, 3, 50)['products'], 7)['total']);
        $this->assertNotNull($a['groups'][0]['workers']);
        $this->assertSame([['id' => 52, 'name' => 'Мастава']], $a['groups'][0]['workers']['foods']);
        $this->assertEquals(0.12, $this->findProduct($a['groups'][0]['workers']['products'], 7)['total']);
        $this->assertEquals(4.17, $this->findProduct($a['day_total'], 7)['total']);

        $e = $j['estimate'];
        $this->assertSame('2026-12-01', $e['date']);
        $this->assertSame(2, $e['precision']);
        $this->assertSame(40, $e['groups'][0]['children_count']);
        $this->assertEquals(1.0, $this->findProduct($this->findFood($e, 1, 31)['products'], 7)['total']);
        $this->assertEquals(6.0, $this->findProduct($this->findFood($e, 1, 31)['products'], 9)['total']);
        $this->assertNull($e['groups'][0]['workers']);
    }

    public function test_workday_before_opening(): void
    {
        $this->freezeAt('2026-11-30 05:30:00');
        [$chef, $kg] = $this->setupChef();
        $friday = $this->day(27);
        $this->numberChildren($friday, $kg->id);
        $this->activeMenus($friday);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);

        $this->assertSame('2026-11-30', $j['today']);
        $this->assertFalse($j['hidden']);
        $this->assertFalse($j['day_opened']);
        $this->assertNull($j['actual']);
        $this->assertSame('2026-11-30', $j['estimate']['date']);
    }

    public function test_hidden_window(): void
    {
        [$chef, $kg] = $this->setupChef();
        $monday = $this->day(30);
        $this->numberChildren($monday, $kg->id);
        $this->activeMenus($monday);
        $this->nextday($kg->id);

        foreach (['2026-11-30 06:00:00', '2026-11-30 07:00:00', '2026-11-30 09:29:00'] as $t) {
            $this->freezeAt($t);
            $j = $this->getMenu($chef);
            $this->assertSame('2026-11-30', $j['today'], $t);
            $this->assertSame(['id' => $kg->id, 'name' => 'Bog\'cha 1'], $j['kindgarden'], $t);
            $this->assertTrue($j['hidden'], $t);
            $this->assertSame('09:30', $j['visible_from'], $t);
            $this->assertFalse($j['day_opened'], $t);
            $this->assertNull($j['actual'], $t);
            $this->assertNull($j['estimate'], $t);
        }

        $this->freezeAt('2026-11-30 09:30:00');
        $j = $this->getMenu($chef);
        $this->assertFalse($j['hidden']);
        $this->assertNull($j['visible_from']);
        $this->assertTrue($j['day_opened']);
        $this->assertNotNull($j['actual']);
        $this->assertNotNull($j['estimate']);
    }

    public function test_today_found_by_date_not_max_id(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        $monday = $this->day(30, self::NOV, 100);
        $this->day(20, self::NOV, 101); // a past day added later, larger id
        $this->numberChildren($monday, $kg->id);
        $this->activeMenus($monday);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);

        $this->assertTrue($j['day_opened']);
        $this->assertNotNull($j['actual']);
        $this->assertSame('2026-11-30', $j['actual']['date']);
        $this->assertEquals(1.125, $this->findProduct($this->findFood($j['actual'], 1, 31)['products'], 7)['total']);
    }

    public function test_today_matches_lowercase_month_en(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        DB::table('months')->where('id', self::NOV)->update(['month_en' => 'november']);
        $monday = $this->day(30);
        $this->numberChildren($monday, $kg->id);
        $this->activeMenus($monday);

        $j = $this->getMenu($chef);

        $this->assertTrue($j['day_opened']);
        $this->assertNotNull($j['actual']);
    }

    public function test_hidden_product_is_excluded(): void
    {
        $this->freezeAt('2026-11-28 14:39:00');
        [$chef, $kg] = $this->setupChef();
        $this->product(20, 'Туз', 1, 1000, 0, 0);
        $this->compositions(self::MENU, self::AGE, [[3, 52, 20, 3], [1, 31, 20, 2]]);
        $friday = $this->day(27);
        $this->workerFood($friday);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);
        $e = $j['estimate'];

        $this->assertNotNull($e['groups'][0]['workers']);
        $this->assertNotContains(20, $this->allProductIds($e));
        $this->assertSame([7, 9], array_column($this->findFood($e, 1, 31)['products'], 'id'));
        $this->assertSame([7, 11], array_column($e['groups'][0]['workers']['products'], 'id'));
        $this->assertSame([7, 11, 9, 15], array_column($e['day_total'], 'id'));
        $this->assertStringNotContainsString('Туз', json_encode($j, JSON_UNESCAPED_UNICODE));
    }

    public function test_group_without_rows_is_omitted(): void
    {
        $this->freezeAt('2026-11-28 14:39:00');
        [$chef, $kg] = $this->setupChef([4, 5]);
        $this->compositions(self::MENU, 5, [[1, 31, 7, 15]]);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);

        $this->assertCount(1, $j['estimate']['groups']);
        $this->assertSame(4, $j['estimate']['groups'][0]['age_range']['id']);
        // day total sums only the present group (no workers here): 45 × (25 + 20 + 45) / 1000
        $this->assertEquals(4.05, $this->findProduct($j['estimate']['day_total'], 7)['total']);
    }

    public function test_other_kindergarten_not_leaked(): void
    {
        $this->freezeAt('2026-11-28 14:39:00');
        $this->catalog();
        $chef = $this->chef();
        $other = $this->kindgarden('Boshqa', [self::AGE], $this->chef('o@t.lo'));
        $this->product(25, 'Балиқ', 1, 1000, 4);
        $this->titlemenu(6, '6-кун');
        $this->compositions(6, self::AGE, [[1, 31, 25, 70]]);
        // the other kindergarten's row is inserted first (lower id)
        $this->nextday($other->id, 99, 9, self::AGE, 6);
        $kg = $this->kindgarden('Bog\'cha 1', [self::AGE], $chef);
        $this->compositions();
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);
        $e = $j['estimate'];

        $this->assertSame($kg->id, $j['kindgarden']['id']);
        $this->assertCount(1, $e['groups']);
        $this->assertSame(45, $e['groups'][0]['children_count']);
        $this->assertSame('5-кун', $e['groups'][0]['menu_name']);
        $this->assertNotContains(25, $this->allProductIds($e));
        $encoded = json_encode($j, JSON_UNESCAPED_UNICODE);
        $this->assertStringNotContainsString('Балиқ', $encoded);
        $this->assertStringNotContainsString('Boshqa', $encoded);
    }

    public function test_kindgarden_not_assigned(): void
    {
        $this->freezeAt('2026-11-28 14:39:00');
        $chef = $this->chef();

        Sanctum::actingAs($chef);
        $r = $this->getJson('/api/v1/chef/menu');

        // The existing KindgardenNotAssignedException renders 422 (ChildrenCountException::httpStatus).
        $r->assertStatus(422);
        $r->assertJsonPath('error', 'kindgarden_not_assigned');
    }

    public function test_no_price_fields(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        $friday = $this->day(27);
        $monday = $this->day(30);
        $this->numberChildren($monday, $kg->id);
        $this->activeMenus($monday);
        $this->workerFood($friday);
        $this->workerFood($monday);
        $this->nextday($kg->id);

        $j = $this->getMenu($chef);
        $this->assertNotNull($j['actual']);
        $this->assertNotNull($j['estimate']);

        foreach ($this->allKeys($j) as $key) {
            foreach (['price', 'cost', 'narx', 'summa'] as $banned) {
                $this->assertStringNotContainsStringIgnoringCase($banned, $key, "key '{$key}'");
            }
        }
    }

    public function test_actual_ignores_past_day_rows_and_other_kindergarten(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        $friday = $this->day(27);
        $monday = $this->day(30);
        // past day: same title_menu_id/age, different weight and different count
        $past = $this->rows();
        $past[0] = [1, 31, 9, 999];
        $past[1] = [1, 31, 7, 999];
        $this->activeMenus($friday, self::MENU, self::AGE, $past);
        $this->numberChildren($friday, $kg->id, 99, 9);
        // another kindergarten's row for today, inserted before ours
        $other = $this->kindgarden('Boshqa', [self::AGE], $this->chef('o@t.lo'));
        $this->numberChildren($monday, $other->id, 77, 7);
        // today
        $this->numberChildren($monday, $kg->id, 45, 6);
        $this->activeMenus($monday);

        $a = $this->getMenu($chef)['actual'];

        $this->assertSame('2026-11-30', $a['date']);
        $this->assertCount(1, $a['groups']);
        $this->assertSame(45, $a['groups'][0]['children_count']);
        $this->assertSame(6, $a['groups'][0]['workers_count']);
        $food31 = $this->findFood($a, 1, 31);
        $this->assertEquals(150, $this->findProduct($food31['products'], 9)['per_child']);
        $this->assertEquals(6.75, $this->findProduct($food31['products'], 9)['total']);
        $this->assertEquals(25, $this->findProduct($food31['products'], 7)['per_child']);
        $this->assertEquals(1.125, $this->findProduct($food31['products'], 7)['total']);
        $this->assertEquals(4.05, $this->findProduct($a['day_total'], 7)['total']);
    }

    public function test_same_day_number_in_other_month_or_year_is_not_today(): void
    {
        $this->freezeAt('2026-11-30 10:00:00');
        [$chef, $kg] = $this->setupChef();
        DB::table('years')->insert(['id' => 2, 'year_name' => '2025', 'year_active' => 0]);
        $monday = $this->day(30, self::NOV, 100);
        $december = $this->day(30, self::DEC, 200);
        $lastYear = (int) DB::table('days')->insertGetId(['id' => 300, 'day_number' => 30, 'month_id' => self::NOV, 'year_id' => 2]);

        $this->numberChildren($monday, $kg->id, 45, 6);
        $this->activeMenus($monday);
        foreach ([$december, $lastYear] as $wrong) {
            $this->numberChildren($wrong, $kg->id, 99, 9);
            $rows = $this->rows();
            $rows[1] = [1, 31, 7, 999];
            $this->activeMenus($wrong, self::MENU, self::AGE, $rows);
        }

        $a = $this->getMenu($chef)['actual'];

        $this->assertNotNull($a);
        $this->assertSame(45, $a['groups'][0]['children_count']);
        $this->assertEquals(1.125, $this->findProduct($this->findFood($a, 1, 31)['products'], 7)['total']);
    }
}
