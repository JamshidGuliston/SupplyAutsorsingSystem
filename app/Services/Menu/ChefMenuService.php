<?php

namespace App\Services\Menu;

use App\Exceptions\ChildrenCount\KindgardenNotAssignedException;
use App\Models\Day;
use App\Models\Kindgarden;
use App\Models\Nextday_namber;
use App\Models\Number_children;
use App\Models\Titlemenu;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Menus for the mobile "Menyu" tab: today's actual menu (number_childrens +
 * active_menus) and the next work day's estimated menu (nextday_nambers +
 * menu_compositions). Repeats the queries of TestController::activmenuPDF and
 * ::nextdaymenuPDF; the numbers are computed by MenuBuilder.
 */
class ChefMenuService
{
    public const ACTUAL_PRECISION = 3;
    public const ESTIMATE_PRECISION = 2;

    public function __construct(private MenuWindow $window, private MenuBuilder $builder) {}

    /**
     * @return array{
     *   today: string,
     *   kindgarden: array{id:int, name:string},
     *   hidden: bool,
     *   visible_from: string|null,
     *   day_opened: bool,
     *   actual: array|null,
     *   estimate: array|null
     * }
     */
    public function getMenu(User $user, Carbon $now): array
    {
        $kindgarden = $this->resolveKindgarden($user);
        $today = $this->window->today($now);

        $result = [
            'today' => $today->format('Y-m-d'),
            'kindgarden' => [
                'id' => (int) $kindgarden->id,
                'name' => (string) $kindgarden->kingar_name,
            ],
            'hidden' => false,
            'visible_from' => null,
            'day_opened' => false,
            'actual' => null,
            'estimate' => null,
        ];

        if ($this->window->isHidden($now)) {
            $result['hidden'] = true;
            $result['visible_from'] = MenuWindow::HIDE_UNTIL;
            return $result;
        }

        $ageRanges = $kindgarden->age_range()
            ->orderBy('age_ranges.id')
            ->get(['age_ranges.id', 'age_ranges.age_name'])
            ->unique('id')
            ->values();

        $todayId = $this->findDayId($today);
        $result['day_opened'] = $todayId !== null;

        if ($todayId !== null) {
            $result['actual'] = $this->actualMenu($kindgarden, $ageRanges, $todayId, $today);
        }
        $result['estimate'] = $this->estimateMenu(
            $kindgarden,
            $ageRanges,
            $this->window->estimateDate($today, $todayId !== null)
        );

        return $result;
    }

    private function resolveKindgarden(User $user): Kindgarden
    {
        $kg = $user->kindgarden()->first();
        if (!$kg) {
            throw new KindgardenNotAssignedException();
        }
        return $kg;
    }

    /**
     * The days row for $today's calendar date (Asia/Tashkent), not the
     * highest id: past days can be added later with larger ids.
     */
    private function findDayId(Carbon $today): ?int
    {
        $id = Day::query()
            ->join('months', 'months.id', '=', 'days.month_id')
            ->join('years', 'years.id', '=', 'days.year_id')
            ->where('days.day_number', (int) $today->day)
            ->whereRaw('LOWER(months.month_en) = ?', [strtolower($today->format('F'))])
            ->where('years.year_name', $today->format('Y'))
            ->orderByDesc('days.id')
            ->value('days.id');

        return $id === null ? null : (int) $id;
    }

    private function actualMenu(Kindgarden $kindgarden, Collection $ageRanges, int $dayId, Carbon $today): ?array
    {
        $ageIds = $ageRanges->pluck('id')->map(fn ($id) => (int) $id)->all();
        if (!$ageIds) {
            return null;
        }

        $rows = Number_children::query()
            ->where('day_id', $dayId)
            ->where('kingar_name_id', $kindgarden->id)
            ->whereIn('king_age_name_id', $ageIds)
            ->orderBy('id')
            ->get(['king_age_name_id', 'kingar_children_number', 'workers_count', 'kingar_menu_id']);

        return $this->menuDay(
            $ageRanges,
            $rows,
            'active_menus',
            $dayId,
            // Worker foods of the actual menu: day id − 1, exactly as activmenuPDF does.
            $dayId - 1,
            $today,
            self::ACTUAL_PRECISION
        );
    }

    private function estimateMenu(Kindgarden $kindgarden, Collection $ageRanges, Carbon $date): ?array
    {
        $ageIds = $ageRanges->pluck('id')->map(fn ($id) => (int) $id)->all();
        if (!$ageIds) {
            return null;
        }

        $rows = Nextday_namber::query()
            ->where('kingar_name_id', $kindgarden->id)
            ->whereIn('king_age_name_id', $ageIds)
            ->orderBy('id')
            ->get(['king_age_name_id', 'kingar_children_number', 'workers_count', 'kingar_menu_id']);

        // Worker foods of the estimate: the latest days row, exactly as nextdaymenuPDF does.
        $latestDayId = Day::max('id');

        return $this->menuDay(
            $ageRanges,
            $rows,
            'menu_compositions',
            null,
            $latestDayId === null ? null : (int) $latestDayId,
            $date,
            self::ESTIMATE_PRECISION
        );
    }

    /**
     * @param Collection $rows  number_childrens / nextday_nambers rows of the kindergarten
     * @param string $itemsTable  active_menus or menu_compositions
     * @param int|null $itemsDayId  active_menus.day_id filter (null for menu_compositions)
     */
    private function menuDay(
        Collection $ageRanges,
        Collection $rows,
        string $itemsTable,
        ?int $itemsDayId,
        ?int $workerDayId,
        Carbon $date,
        int $precision
    ): ?array {
        // One group row per age range: the first by id, like the PDFs' $menu[0].
        $rowByAge = [];
        foreach ($rows as $row) {
            $ageId = (int) $row->king_age_name_id;
            if (!isset($rowByAge[$ageId])) {
                $rowByAge[$ageId] = $row;
            }
        }
        if (!$rowByAge) {
            return null;
        }

        $ageIds = array_keys($rowByAge);
        $menuIds = array_values(array_unique(array_map(
            fn ($row) => (int) $row->kingar_menu_id,
            $rowByAge
        )));

        $items = $this->items($itemsTable, $itemsDayId, $menuIds, $ageIds);
        $workerFoods = $this->workerFoods($workerDayId, $menuIds, $ageIds);
        $menuNames = Titlemenu::whereIn('id', $menuIds)->pluck('menu_name', 'id');

        $groups = [];
        foreach ($ageRanges as $age) {
            $ageId = (int) $age->id;
            $row = $rowByAge[$ageId] ?? null;
            if (!$row) {
                continue;
            }
            $menuId = (int) $row->kingar_menu_id;
            $key = $this->pairKey($menuId, $ageId);

            $groups[] = [
                'age_range' => ['id' => $ageId, 'name' => (string) $age->age_name],
                'menu_name' => (string) ($menuNames[$menuId] ?? ''),
                'children_count' => (int) $row->kingar_children_number,
                'workers_count' => (int) $row->workers_count,
                'worker_food_ids' => $workerFoods[$key] ?? [],
                'items' => $items[$key] ?? [],
            ];
        }

        return [
            'date' => $date->format('Y-m-d'),
            'precision' => $precision,
        ] + $this->builder->build($groups, $precision);
    }

    /**
     * Menu rows joined like the PDFs (meal_times, food, products) plus sizes
     * for the unit; only products with hide = 1. Explicit columns: the joined
     * tables would otherwise overwrite `id`.
     *
     * @return array<string, list<array>>  pairKey(menu, age) => MenuBuilder items
     */
    private function items(string $table, ?int $dayId, array $menuIds, array $ageIds): array
    {
        $query = DB::table($table)
            ->join('meal_times', "{$table}.menu_meal_time_id", '=', 'meal_times.id')
            ->join('food', "{$table}.menu_food_id", '=', 'food.id')
            ->join('products', "{$table}.product_name_id", '=', 'products.id')
            ->leftJoin('sizes', 'sizes.id', '=', 'products.size_name_id')
            ->where('products.hide', 1)
            ->whereIn("{$table}.title_menu_id", $menuIds)
            ->whereIn("{$table}.age_range_id", $ageIds);

        if ($dayId !== null) {
            $query->where("{$table}.day_id", $dayId);
        }

        $rows = $query->orderBy("{$table}.id")->get([
            "{$table}.title_menu_id as menu_id",
            "{$table}.age_range_id as age_id",
            "{$table}.menu_meal_time_id as meal_time_id",
            'meal_times.meal_time_name',
            "{$table}.menu_food_id as food_id",
            'food.food_name',
            "{$table}.product_name_id as product_id",
            'products.product_name',
            'sizes.size_name as unit',
            'products.div',
            'products.sort',
            "{$table}.weight",
        ]);

        $out = [];
        foreach ($rows as $r) {
            $out[$this->pairKey((int) $r->menu_id, (int) $r->age_id)][] = [
                'meal_time_id' => (int) $r->meal_time_id,
                'meal_time_name' => (string) $r->meal_time_name,
                'food_id' => (int) $r->food_id,
                'food_name' => (string) $r->food_name,
                'product_id' => (int) $r->product_id,
                'product_name' => (string) $r->product_name,
                'unit' => (string) ($r->unit ?? ''),
                'div' => (float) $r->div,
                'sort' => (int) $r->sort,
                'weight' => (float) $r->weight,
            ];
        }

        return $out;
    }

    /**
     * @return array<string, list<int>>  pairKey(menu, age) => titlemenu_foods.food_id list
     */
    private function workerFoods(?int $dayId, array $menuIds, array $ageIds): array
    {
        if ($dayId === null) {
            return [];
        }

        $rows = DB::table('titlemenu_foods')
            ->where('day_id', $dayId)
            ->whereIn('titlemenu_id', $menuIds)
            ->whereIn('worker_age_id', $ageIds)
            ->orderBy('id')
            ->get(['titlemenu_id', 'worker_age_id', 'food_id']);

        $out = [];
        foreach ($rows as $r) {
            $out[$this->pairKey((int) $r->titlemenu_id, (int) $r->worker_age_id)][] = (int) $r->food_id;
        }

        return $out;
    }

    private function pairKey(int $menuId, int $ageId): string
    {
        return $menuId . ':' . $ageId;
    }
}
