# Mobile "Menyu" Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chefs see today's actual menu and the next work day's estimated menu in a new "Menyu" tab, as a phone-friendly list with per-child grams and totals, fed by a new `GET /api/v1/chef/menu`.

**Architecture:** Server: a pure `MenuBuilder` turns menu rows into the response tree (meals → foods → products, workers block, day total) with the PDF formulas; `ChefMenuService` does the queries (actual: `number_childrens` + `active_menus`; estimate: `nextday_nambers` + `menu_compositions`) and the 06:00–09:30 hide window via `MenuWindow`; `MenuController` exposes it. App: `api/menu.ts` + MMKV cache + `lib/menuView.ts` pure decisions + `components/menu/*` + `MenuScreen` as the 2nd tab.

**Tech Stack:** Laravel 8 / PHP 8.3 (PHPUnit, SQLite `:memory:`), React Native 0.74.5, TypeScript, @tanstack/react-query 5, react-native-mmkv 2.12.2, react-native-svg 15.3.0, Jest 29 + @testing-library/react-native.

**Spec:** [docs/superpowers/specs/2026-11-28-mobile-menu-design.md](../specs/2026-11-28-mobile-menu-design.md) (Uzbek) + mockup [01-menyu.html](../specs/2026-11-28-mobile-menu-mockups/01-menyu.html). Style rules: [2026-11-26-mobile-ui-b-design.md](../specs/2026-11-26-mobile-ui-b-design.md).

## Global Constraints

- Branch `feature/mobile-ui-redesign`. Commit after every task; messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- PHP binary: `D:/OSPanel/modules/PHP-8.3/PHP/php.exe` (composer platform check requires ≥ 8.3). Server tests: `$PHP vendor/bin/phpunit <path>` from repo root.
- **Never run server tests or migrations against the dev/prod database.** phpunit.xml forces SQLite `:memory:`; before the first run confirm `bootstrap/cache/config.php` does not exist (a config cache would bypass it). Ad-hoc migrate probes only with `APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=<scratch file>`.
- Do not modify `TestController` PDF code, web views, Telegram code, or the children-count form and its copy ("Ertangi menyu uchun" stays).
- No price/cost fields anywhere in the API or app. Only the chef's own kindergarten.
- Mobile: no hex colors, `fontSize`, `fontWeight` in components/screens (tokens in `src/theme/*` only); no emoji in `src` (architecture test enforces); **no new npm packages**, never `npm update`; Tashkent time only via `src/lib/uzTime.ts` helpers (no `Intl`, no `toLocaleString`); debug panel shape `{__DEV__ && debugInfo && (`.
- Mobile checks: `cd mobile && npx jest <path>`; whole suite `npx jest`; types `npx tsc --noEmit` (exit 0).
- Rounding: estimate totals 2 decimals, actual totals 3 decimals, PHP `round()` on the server; the app never re-rounds.
- Hide window: Monday–Friday, 06:00 ≤ Tashkent time < 09:30. Weekends never hidden.

## Review Focus

1. A product in a menu with `products.hide = 0` must not appear anywhere (dish rows, workers, day total) — Task 4 test `test_hidden_product_is_excluded`.
2. A kindergarten with two age groups where only one has menu rows shows only that group; day total sums only present groups — Task 3 `test_two_groups_day_total_sums_both` + Task 4 `test_group_without_rows_is_omitted`.
3. A misconfigured product with `div = 0` must not crash the menu: its totals become `null` (shown "—") — Task 3 `test_zero_div_gives_null_totals`, Task 6 `formatTotal(null)`.
4. Yesterday's cached menu opened offline today must not show as today's actual menu — Task 8 `stale cache hides yesterday's actual menu`.
5. Screen left open across 09:30 shows menus without a manual pull — Task 8 `refetches when the 06:00–09:30 window ends`.

---

### Task 1: Sync with master and make the fresh-migration chain run on SQLite

**Files:**
- Modify: `database/migrations/2022_01_11_080201_remove_age_name_id_colum_from_food_compositions.php`
- Modify: `database/migrations/2022_01_11_095738_add_product_name_id_to_menu_compositions_table.php`
- Modify: any further migration that fails on a fresh SQLite database (same guard style)

**Interfaces:** Produces: `vendor/bin/phpunit` runs on SQLite `:memory:` with the whole migration chain (later tasks' DB tests depend on this).

- [ ] **Step 1: Merge master** — `git fetch origin && git merge origin/master` (brings PR #1 and #2, server-only). Resolve any conflict in `routes/api.php` keeping both sides' routes. Run `cd mobile && npx jest` → all pass (mobile untouched).
- [ ] **Step 2: Reproduce** — `$PHP vendor/bin/phpunit tests/Feature/Api/V1/Chef/ChildrenCountTest.php`. Expected: errors "SQLite doesn't support multiple calls to dropColumn / renameColumn in a single modification" from `2022_01_11_080201…`.
- [ ] **Step 3: Fix the two known migrations** — in `080201` split the two `dropColumn` calls in `up()` into two separate `Schema::table` calls, each guarded by `Schema::hasColumn`; in `095738` guard each added column with `if (!Schema::hasColumn('menu_compositions', …))`. Guards only — the migrations must still do the same thing on a database that lacks the columns, and nothing on production (already migrated).
- [ ] **Step 4: Iterate** — rerun Step 2; for each further failing migration apply the minimal guard/split of the same kind. Do not change column types, defaults or data. Stop when migrations complete.
- [ ] **Step 5: Verify** — `$PHP vendor/bin/phpunit tests/Feature/Api/V1/Chef/ChildrenCountTest.php tests/Unit/Services/ChildrenCount/ChildrenCountWindowTest.php` → PASS. Then run `$PHP vendor/bin/phpunit` once and record the pass/fail counts in the commit message body as the baseline (pre-existing failures are not fixed in this plan).
- [ ] **Step 6: Commit** — `fix(migrations): let the fresh migration chain run on SQLite for tests` (plus the merge commit from Step 1).

---

### Task 2: `MenuWindow` — hide window and estimate date

**Files:**
- Create: `app/Services/Menu/MenuWindow.php`
- Test: `tests/Unit/Services/Menu/MenuWindowTest.php`

**Interfaces:**
- Produces (all `Carbon` arguments are instants; the class converts to `Asia/Tashkent`):
  - `public const TIMEZONE = 'Asia/Tashkent'; HIDE_FROM = '06:00'; HIDE_UNTIL = '09:30';`
  - `isHidden(Carbon $now): bool` — Mon–Fri and `06:00 ≤ local < 09:30`.
  - `today(Carbon $now): Carbon` — Tashkent date at 00:00 local.
  - `estimateDate(Carbon $today, bool $dayOpened): Carbon` — opened → next weekday after `$today`; not opened and `$today` is Mon–Fri → `$today`; not opened and weekend → next Monday.

- [ ] **Step 1: Write failing tests** (style of `tests/Unit/Services/ChildrenCount/ChildrenCountWindowTest.php`; build instants with `Carbon::parse('… HH:MM', 'Asia/Tashkent')`):
  - `test_hidden_window_edges`: Mon 2026-11-30 05:59 → false; 06:00 → true; 09:29 → true; 09:30 → false.
  - `test_weekend_is_never_hidden`: Sat 2026-11-28 07:00 → false; Sun 2026-11-29 08:00 → false.
  - `test_estimate_date`: (Sat 2026-11-28, false) → `2026-11-30`; (Sun 2026-11-29, false) → `2026-11-30`; (Mon 2026-11-30, false) → `2026-11-30`; (Mon 2026-11-30, true) → `2026-12-01`; (Fri 2026-11-27, true) → `2026-11-30`. Assert with `->toDateString()`.
  - `test_today_uses_tashkent_date`: `Carbon::parse('2026-11-29 20:30:00', 'UTC')` → `2026-11-30`.
- [ ] **Step 2: Run** — `$PHP vendor/bin/phpunit tests/Unit/Services/Menu/MenuWindowTest.php` → FAIL (class not found).
- [ ] **Step 3: Implement** `App\Services\Menu\MenuWindow` with the signatures above.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(menu): MenuWindow for the 06:00–09:30 hide window and estimate date`.

---

### Task 3: `MenuBuilder` — PDF formulas on plain rows

**Files:**
- Create: `app/Services/Menu/MenuBuilder.php`
- Test: `tests/Unit/Services/Menu/MenuBuilderTest.php`

**Interfaces:**
- Produces: `MenuBuilder::build(array $groups, int $precision): array` returning `['groups' => [...], 'day_total' => [...]]` (the service adds `date` and `precision`).
  - Input group: `['age_range' => ['id' => int, 'name' => string], 'menu_name' => string, 'children_count' => int, 'workers_count' => int, 'items' => list<Item>, 'worker_food_ids' => list<int>]`.
  - `Item`: `['meal_time_id' => int, 'meal_time_name' => string, 'food_id' => int, 'food_name' => string, 'product_id' => int, 'product_name' => string, 'unit' => string, 'div' => float, 'sort' => int, 'weight' => float]`.
  - Output group: `age_range`, `menu_name`, `children_count`, `workers_count`, `meals: [{id, name, foods: [{id, name, products: [Product]}]}]`, `workers: {foods: [{id, name}], products: [WorkerProduct]} | null`.
  - `Product`: `{id, name, unit, per_child, per_child_unit, total}`; `WorkerProduct`: `{id, name, unit, per_person, per_child_unit, total}`; day total row: `{id, name, unit, total}`.
- Rules (spec §5.3–5.4): `per_child` = raw `weight`; `per_child_unit` = `unit` when `div == 1`, otherwise `'g'`; dish `total = round(children × weight ÷ div, precision)`; worker per-person = Σ weight of items with `meal_time_id === 3` whose `food_id` ∈ `worker_food_ids`, grouped by product; worker `total = round(workers × per_person ÷ div, precision)`; `workers = null` when `workers_count === 0` or no worker products; worker `foods` = those meal-3 foods, by food id; day total per product = `round(Σ_groups (Σ weight × children + worker per_person × workers) ÷ div, precision)` (sum raw, round once). `div ≤ 0` → every total of that product (dish, worker, day) is `null`. Order: meals by `meal_time_id`, foods by `food_id`, products and day total by `sort` then `id`.

- [ ] **Step 1: Write failing tests** using this fixture (group A): age `{4, '3-7 ёш'}`, menu `'5-кун'`, children 45, workers 6, worker_food_ids `[52, 999]`, items:
  meal 1 `'Нонушта'` food 31 `'Сутли гуруч бўтқа'`: product 7 `'Гуруч'` `'кг'` div 1000 sort 1 weight 25; product 9 `'Сут'` `'л'` div 1000 sort 3 weight 150 ·
  meal 3 `'Тушлик'` food 52 `'Мастава'`: product 7 weight 20; product 11 `'Мол гўшти'` `'кг'` div 1000 sort 2 weight 30 ·
  meal 3 food 50 `'Палов'`: product 7 weight 45 ·
  meal 4 `'Полдник'` food 60 `'Тухум'`: product 15 `'Тухум'` `'дона'` div 1 sort 5 weight 1.
  - `test_structure_and_order`: meal ids `[1, 3, 4]`; meal 3 food ids `[50, 52]`; food 31 product ids `[7, 9]`.
  - `test_dish_totals_precision_2`: food 31: Гуруч `per_child 25`, `per_child_unit 'g'`, `total 1.13`; Сут `6.75`; food 50 Гуруч `2.03`; food 52 Гуруч `0.9`, Мол гўшти `1.35`; food 60 Тухум `per_child_unit 'дона'`, `total 45.0`.
  - `test_dish_totals_precision_3`: same fixture, precision 3 → food 31 Гуруч `1.125`, food 50 Гуруч `2.025`.
  - `test_workers_block`: foods `[{id 52, name 'Мастава'}]` (999 ignored); products Гуруч `per_person 20, total 0.12`, Мол гўшти `per_person 30, total 0.18`, in that order.
  - `test_workers_null_when_no_workers`: workers_count 0 → `workers === null`; worker_food_ids `[]` → `null`.
  - `test_day_total`: ids `[7, 11, 9, 15]` with totals `4.17, 1.53, 6.75, 45.0`.
  - `test_two_groups_day_total_sums_both`: add group B `{5, '1-3 ёш'}`, children 20, workers 6, worker_food_ids `[]`, one item meal 1 food 31 product 7 weight 15 → day total Гуруч `4.47`; group B `workers === null`.
  - `test_zero_div_gives_null_totals`: add item meal 1 food 31 product 20 `'Туз'` `'кг'` div 0 sort 9 weight 2 → its dish `total null`, `per_child 2`, and day total row `total null`; other totals unchanged.
- [ ] **Step 2: Run** — `$PHP vendor/bin/phpunit tests/Unit/Services/Menu/MenuBuilderTest.php` → FAIL.
- [ ] **Step 3: Implement** `MenuBuilder::build` (no DB access, no Eloquent).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(menu): MenuBuilder computes dish, staff and day totals like the PDFs`.

---

### Task 4: `ChefMenuService`, `MenuController`, route

**Files:**
- Create: `app/Services/Menu/ChefMenuService.php`
- Create: `app/Http/Controllers/Api/V1/Chef/MenuController.php`
- Modify: `routes/api.php` (chef group: `Route::get('menu', [MenuController::class, 'show']);`)
- Test: `tests/Feature/Api/V1/Chef/MenuTest.php`

**Interfaces:**
- Consumes: `MenuWindow` (Task 2), `MenuBuilder::build` (Task 3), `KindgardenNotAssignedException` (existing, renders `kindgarden_not_assigned`).
- Produces: `ChefMenuService::getMenu(User $user, Carbon $now): array` with exactly the spec §6 shape: `today` (Y-m-d), `kindgarden {id, name}`, `hidden`, `visible_from` (`'09:30'` or `null`), `day_opened`, `actual`, `estimate`; each menu day = `MenuBuilder` output + `date` (Y-m-d) + `precision` (actual 3, estimate 2). `MenuController::show(Request): JsonResponse`.
- Query rules (spec §5.1–5.2; select explicit columns — joined tables overwrite `id`):
  - Kindergarten: `$user->kindgarden()->first()` or throw `KindgardenNotAssignedException`. Groups: the kindergarten's `age_range`, by id; a group without rows is omitted.
  - Hidden (`MenuWindow::isHidden`) → `hidden true`, `visible_from '09:30'`, `day_opened false`, `actual null`, `estimate null`; no menu queries.
  - Today's day: `days` joined to `months` (`days.month_id`) and `years` (`days.year_id`) where `day_number` = local day, `months.month_en` = local `format('F')`, `years.year_name` = local year; highest id if several. Found → `day_opened true`.
  - Actual (only if opened): `number_childrens` (day, kindergarten, age) → items from `active_menus` (`day_id`, `title_menu_id` = `kingar_menu_id`, `age_range_id`) joined `meal_times`, `food`, `products` (`hide = 1`), `sizes`; worker foods `titlemenu_foods.food_id` where `day_id = today.id − 1`, `worker_age_id` = age, `titlemenu_id` = menu. `actual = null` when no group has rows.
  - Estimate: `nextday_nambers` (kindergarten, age) → items from `menu_compositions` (`title_menu_id`, `age_range_id`) with the same joins; worker foods with `day_id` = `Day::max('id')`; `date = MenuWindow::estimateDate(today, day_opened)`. `estimate = null` when no group has rows.
  - `menu_name` = `titlemenus.menu_name` of `kingar_menu_id`.

- [ ] **Step 1: Write failing feature tests** — fixture helper modeled on `chefWithKindgarden()` in `tests/Feature/Api/V1/Chef/ChildrenCountTest.php` (Roles::CHEF user, `user_kindgardens`, `age_range_kindgarden`), inserting sizes, products, meal_times, food, titlemenus, menu_compositions, active_menus, titlemenu_foods, years, months (`month_en` = 'November'), days via `DB::table` with all NOT NULL columns; reuse Task 3's numbers (45 children, 6 workers, Гуруч 25 g …). Freeze time with `Carbon::setTestNow`.
  - `test_requires_auth`: no token → 401.
  - `test_weekend_estimate_only`: Sat 2026-11-28 14:39 Tashkent, no today day, nextday rows → `today '2026-11-28'`, `hidden false`, `day_opened false`, `actual null`, `estimate.date '2026-11-30'`, `estimate.precision 2`, food 31 Гуруч `total 1.13`, `day_total` Гуруч `4.17`.
  - `test_workday_actual_and_estimate`: Mon 2026-11-30 10:00, day row for 30 November with number_childrens + active_menus, worker food on `day_id − 1`, nextday rows → `day_opened true`, `actual.date '2026-11-30'`, `actual.precision 3`, actual Гуруч in food 31 `1.125`, actual workers present, `estimate.date '2026-12-01'`.
  - `test_workday_before_opening`: Mon 2026-11-30 05:30, latest day is Friday 27 → `day_opened false`, `actual null`, `estimate.date '2026-11-30'`.
  - `test_hidden_window`: Mon 2026-11-30 07:00 → `hidden true`, `visible_from '09:30'`, `actual null`, `estimate null`; 09:30 → `hidden false`.
  - `test_today_found_by_date_not_max_id`: insert today's day, then a past day with a larger id → still `day_opened true` and actual present.
  - `test_hidden_product_is_excluded`: a composition row with a `hide = 0` product → absent from foods, workers, `day_total`.
  - `test_group_without_rows_is_omitted`: kindergarten has ages 4 and 5, nextday rows only for 4 → `estimate.groups` has one group.
  - `test_other_kindergarten_not_leaked`: another kindergarten's nextday rows with a distinct product → not present.
  - `test_kindgarden_not_assigned`: chef without kindergarten → 403 `error 'kindgarden_not_assigned'`.
  - `test_no_price_fields`: response JSON contains none of `price`, `cost`, `narx`, `summa` keys (recursive key scan).
- [ ] **Step 2: Run** — `$PHP vendor/bin/phpunit tests/Feature/Api/V1/Chef/MenuTest.php` → FAIL (404 / class missing).
- [ ] **Step 3: Implement** service, controller (`response()->json($svc->getMenu($request->user(), Carbon::now()))`), route inside the existing `chef` group (no extra throttle).
- [ ] **Step 4: Run** → PASS; also rerun `tests/Feature/Api/V1/Chef/ChildrenCountTest.php` → PASS.
- [ ] **Step 5: Commit** — `feat(api): GET /api/v1/chef/menu with actual and estimated menus`.

---

### Task 5: App data layer — types, API call, cache, hook

**Files:**
- Create: `mobile/src/api/menu.ts`
- Create: `mobile/src/menu/menuCache.ts`
- Modify: `mobile/src/auth/authStore.ts` (`clearSession` also calls `clearMenuCache()`)
- Modify: `mobile/src/components/ChildrenCountSection.tsx` (submit `onSuccess` also `qc.invalidateQueries({ queryKey: MENU_KEY })`)
- Test: `mobile/__tests__/menu/menuCache.test.ts`, `mobile/__tests__/api/menu.test.tsx`

**Interfaces:**
- Produces (`api/menu.ts`): types `MenuProduct {id; name; unit; per_child: number; per_child_unit: string; total: number | null}`, `MenuWorkerProduct` (same with `per_person` instead of `per_child`), `MenuFood {id; name; products: MenuProduct[]}`, `MenuMeal {id; name; foods: MenuFood[]}`, `MenuGroup {age_range: {id; name}; menu_name; children_count; workers_count; meals: MenuMeal[]; workers: {foods: {id; name}[]; products: MenuWorkerProduct[]} | null}`, `MenuDayTotal {id; name; unit; total: number | null}`, `MenuDay {date: string; precision: 2 | 3; groups: MenuGroup[]; day_total: MenuDayTotal[]}`, `MenuResponse {today: string; kindgarden: {id; name}; hidden: boolean; visible_from: string | null; day_opened: boolean; actual: MenuDay | null; estimate: MenuDay | null}`; `getMenu(): Promise<MenuResponse>` (`api.get('/chef/menu')`); `MENU_KEY = ['menu'] as const`; `useMenu(): UseQueryResult<MenuResponse>`.
- Produces (`menu/menuCache.ts`): MMKV `new MMKV({ id: 'menu' })`, key `'menu.last.v1'`; `saveMenu(data: MenuResponse, fetchedAt: number): void`, `loadMenu(): { data: MenuResponse; fetchedAt: number } | null` (null on missing/corrupt JSON or wrong shape), `clearMenuCache(): void`.
- `useMenu`: `queryFn` = `getMenu()` then `saveMenu(data, Date.now())`; `initialData` / `initialDataUpdatedAt` from `loadMenu()`; `staleTime: 30_000`.

- [ ] **Step 1: Write failing tests**
  - menuCache: round-trip `saveMenu(sample, 1764560700000)` → `loadMenu()` equals `{data: sample, fetchedAt: 1764560700000}`; corrupt string under the key → `null`; `clearMenuCache()` → `null`.
  - useMenu (render a probe component in a `QueryClientProvider`, `api.get` mocked as in `__tests__/screens/HomeScreen.test.tsx`): success → data equals response and `loadMenu()?.data` equals it; with a saved cache and `api.get` never resolving → first render already has cached data; `api.get` rejects with a saved cache → `isError` true and data still the cached object.
  - authStore: after `clearSession()`, `loadMenu()` is `null` (extend the existing authStore test).
- [ ] **Step 2: Run** — `npx jest __tests__/menu __tests__/api/menu.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the two modules, the `clearSession` line and the `MENU_KEY` invalidation.
- [ ] **Step 4: Run** the same + `npx jest __tests__/auth __tests__/screens/HomeScreen.test.tsx` → PASS.
- [ ] **Step 5: Commit** — `feat(menu): menu API types, cache and useMenu hook`.

---

### Task 6: `lib/menuView.ts` — pure display decisions

**Files:**
- Create: `mobile/src/lib/menuView.ts`
- Modify: `mobile/src/lib/uzTime.ts` (add `uzDateLabelForKey`, `weekdayForKey`)
- Test: `mobile/__tests__/lib/menuView.test.ts`, extend `mobile/__tests__/lib/uzTime.test.ts`

**Interfaces:**
- Consumes: `MenuResponse` (Task 5).
- Produces:
  - `uzTime`: `uzDateLabelForKey(key: string): string` ("YYYY-MM-DD" → "Dushanba, 30-noyabr"); `weekdayForKey(key: string): number` (0 = Sunday).
  - `menuView`: `isMenuHiddenNow(now: Date): boolean`; `msUntilMenuVisible(now: Date): number | null`; `formatTotal(v: number | null, precision: 2 | 3): string` ("—" for null, comma decimal); `formatPerUnit(v: number): string` (trailing zeros dropped, comma); `relDayLabel(key: string, todayKey: string): string` ("Bugun" / "Ertaga" / weekday name); `isWeekendKey(key: string): boolean`; `applyStaleGuard(d: MenuResponse, todayKey: string): MenuResponse` (if `d.today !== todayKey` → `day_opened false`, `actual null`, `today todayKey`, `hidden false`); `menuLayout(d: MenuResponse): { segments: boolean; defaultTab: 'actual' | 'estimate' }` (no segments when `isWeekendKey(d.today) && !d.day_opened`; default `actual` when `d.actual` else `estimate`).

- [ ] **Step 1: Write failing tests** (instants in UTC; Tashkent = UTC+5):
  - `isMenuHiddenNow`: `2026-11-30T00:59Z` false; `01:00Z` true; `04:29Z` true; `04:30Z` false; `2026-11-28T02:00Z` (Saturday) false.
  - `msUntilMenuVisible`: `2026-11-30T01:00Z` → `12_600_000`; `2026-11-30T05:00Z` → `null`.
  - `formatTotal`: `(1.13, 2)` "1,13"; `(2, 2)` "2,00"; `(0.76, 3)` "0,760"; `(45, 2)` "45,00"; `(null, 3)` "—".
  - `formatPerUnit`: `25` "25"; `0.5` "0,5"; `12.5` "12,5".
  - `relDayLabel`: `('2026-11-28','2026-11-28')` "Bugun"; `('2026-11-29','2026-11-28')` "Ertaga"; `('2026-11-30','2026-11-28')` "Dushanba"; `('2026-12-01','2026-11-30')` "Ertaga".
  - `uzDateLabelForKey('2026-11-30')` "Dushanba, 30-noyabr"; `weekdayForKey('2026-11-28')` 6; `isWeekendKey('2026-11-29')` true, `('2026-11-27')` false.
  - `applyStaleGuard`: data with `today '2026-11-27'`, `day_opened true`, actual set, todayKey `'2026-11-28'` → actual null, day_opened false, estimate untouched; same-day data returned unchanged (`toBe`).
  - `menuLayout`: Saturday, not opened → `{segments: false, defaultTab: 'estimate'}`; Monday with actual → `{segments: true, defaultTab: 'actual'}`; Monday, actual null → `{segments: true, defaultTab: 'estimate'}`.
- [ ] **Step 2: Run** — `npx jest __tests__/lib/menuView.test.ts __tests__/lib/uzTime.test.ts` → FAIL.
- [ ] **Step 3: Implement** (reuse `uzTime`'s WEEKDAYS/MONTHS and `tashkentDateKey`/`tashkentHHMM`; no `Intl`).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(menu): pure menu display helpers`.

---

### Task 7: Menu components (one day's list)

**Files:**
- Create: `mobile/src/components/menu/MenuDayView.tsx` (mark card, age chips, info row, meals, workers, day total)
- Create: `mobile/src/components/menu/MenuFoodCard.tsx` (one dish card / workers card / day-total card with column header)
- Create: `mobile/src/components/Segmented.tsx` (two-option switch primitive)
- Create: `mobile/src/components/icons/MenuIcon.tsx`
- Modify: `mobile/src/theme/typography.ts`, `mobile/src/theme/colors.ts` (only tokens the mockup needs that do not exist yet, e.g. a heavy letter-spaced mark variant, an uppercase meal-time variant, warn/ok border colors — values from `01-menyu.html`)
- Test: `mobile/__tests__/components/menu/MenuDayView.test.tsx`, `mobile/__tests__/components/Segmented.test.tsx`

**Interfaces:**
- Consumes: Task 5 types; Task 6 `formatTotal`, `formatPerUnit`, `uzDateLabelForKey`; existing `Card`, `AppText`, `Pill`.
- Produces: `MenuDayView({ day, kind }: { day: MenuDay; kind: 'actual' | 'estimate' })` (owns the selected-group state); `Segmented<T extends string>({ options, value, onChange, testID }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; testID?: string })`; `MenuIcon(p: IconProps)`.
- Copy (exact): estimate mark "TAXMINIY MENYU" + `${uzDateLabelForKey(date)} uchun. Haqiqiy menyu shu kuni tasdiqlanadi.`; actual mark "HAQIQIY MENYU" + `uzDateLabelForKey(date)`; info chips: group name (only when one group), `${children_count} bola`, `${workers_count} xodim`; dish header "Mahsulot" / "1 bola" / "Jami"; workers title `Xodimlar ovqati · ${workers_count} kishi`, header "Mahsulot" / "1 xodim" / "Jami"; day-total title "Kun bo'yi jami · ombordan olish", note "Barcha guruhlar, bolalar va xodimlar", header "Bolalar + xodimlar" / "Jami". Uppercase look via typography `textTransform`, not by changing strings. Product row: name, `${formatPerUnit(per_child)} ${per_child_unit}`, `${formatTotal(total, precision)} ${unit}` (total "—" without unit when null). All dishes always expanded.

- [ ] **Step 1: Write failing tests** with a fixture equal to Task 4's weekend response (one group) and a two-group variant:
  - estimate renders "TAXMINIY MENYU", "Dushanba, 30-noyabr uchun. Haqiqiy menyu shu kuni tasdiqlanadi.", "45 bola", "6 xodim", "Сутли гуруч бўтқа", "25 g", "1,13 кг", "1 дона", "45,00 дона".
  - actual (precision 3) renders "HAQIQIY MENYU" and "1,125 кг".
  - workers: "Xodimlar ovqati · 6 kishi", "0,12 кг"; group with `workers: null` → no "Xodimlar ovqati" text.
  - day total: "Kun bo'yi jami · ombordan olish", "Barcha guruhlar, bolalar va xodimlar", "4,17 кг".
  - two groups: chips "3-7 ёш" and "1-3 ёш" shown; pressing "1-3 ёш" shows "20 bola"; one group → no chip buttons (group name appears once in the info row).
  - null total → "—".
  - Segmented: renders labels, `onChange` called with the pressed value, selected option has `accessibilityState.selected` true.
- [ ] **Step 2: Run** — `npx jest __tests__/components/menu __tests__/components/Segmented.test.tsx` → FAIL.
- [ ] **Step 3: Implement** to the mockup (phones 1–3), tokens only.
- [ ] **Step 4: Run** → PASS; `npx jest __tests__/architecture` (no emoji/hex) → PASS.
- [ ] **Step 5: Commit** — `feat(menu): menu day list components`.

---

### Task 8: `MenuScreen`, tab, states, version

**Files:**
- Create: `mobile/src/screens/MenuScreen.tsx`
- Modify: `mobile/src/screens/index.ts`, `mobile/src/navigation/MainTabs.tsx` (tab order Bosh, Menyu, Davomat, Xabarlar, Profil; name `Menu`, label "Menyu", icon `MenuIcon`)
- Modify: `mobile/android/app/build.gradle` (`versionCode 6`, `versionName "1.3.0"`)
- Test: `mobile/__tests__/screens/MenuScreen.test.tsx`

**Interfaces:**
- Consumes: `useMenu`, `MENU_KEY`, `loadMenu` (Task 5); all of Task 6; `MenuDayView`, `Segmented`, `MenuIcon` (Task 7); existing `HeroScreen`, `Hero`, `Pill`, `EmptyState`, `IconCircle`, `ClockIcon`, `Banner`, `LoadFailed`, `Skeleton`, `userFacingError`, `tashkentDateKey`, `tashkentHHMM`.
- Behavior (spec §7): hero = "Menyu" title + kindergarten name pill when data is present. Hidden when `data?.hidden || isMenuHiddenNow(now)` → only an `EmptyState` (warn tone, clock icon) "Menyular tayyorlanmoqda" / "Bolalar soni aniqlangach, 09:30 dan keyin bugungi haqiqiy va keyingi ish kuni taxminiy menyusi shu yerda chiqadi." — beats every other state including cache. While hidden, a timer for `msUntilMenuVisible(now)` re-renders and invalidates `MENU_KEY`. Otherwise data passes through `applyStaleGuard(data, tashkentDateKey(now))`, then `menuLayout`. Segment labels `Haqiqiy · Bugun` and `Taxminiy · ${relDayLabel(estimate.date, today)}` (just "Taxminiy" when estimate is null). Actual tab empty: `day_opened false` → "Bugungi menyu hali tayyor emas" / "Texnolog kunni ochgandan keyin shu yerda chiqadi. Hozircha taxminiy menyuni ko'rishingiz mumkin."; `day_opened true` → "Bugun bog'changiz uchun menyu yo'q" / "Texnologga murojaat qiling.". Estimate empty: "Keyingi ish kuni menyusi hali tuzilmagan" / "Texnolog menyuni tuzgach shu yerda chiqadi.". Loading without data → skeleton cards. Error without data → `LoadFailed` with `userFacingError(error)` and retry. Error with data → warn `Banner` `Internet yo'q · ${tashkentHHMM(new Date(dataUpdatedAt))} dagi menyu` above the content. Pull-to-refresh invalidates `MENU_KEY` (same pattern as `HomeScreen`).

- [ ] **Step 1: Write failing tests** (pattern of `__tests__/screens/HomeScreen.test.tsx`: mock `../../src/api/client`; `jest.useFakeTimers()` + `jest.setSystemTime(...)`; clear the menu MMKV store between tests):
  - weekend estimate only: now `2026-11-28T09:39:00Z`, response Saturday/no day/estimate → no "Haqiqiy · Bugun", shows "TAXMINIY MENYU", "1,13 кг".
  - workday segments: now `2026-11-30T05:00:00Z`, actual + estimate (`2026-12-01`) → "HAQIQIY MENYU" first; press "Taxminiy · Ertaga" → "TAXMINIY MENYU".
  - not ready: Monday 05:00Z response `day_opened false`, estimate present → actual tab shows "Bugungi menyu hali tayyor emas" (press "Haqiqiy · Bugun" if estimate is the default).
  - server hidden: response `hidden true` at a non-window clock → "Menyular tayyorlanmoqda", no segment labels.
  - clock hidden beats cache: `saveMenu(fullResponse, Date.parse('2026-11-30T00:30:00Z'))`, now `2026-11-30T01:30:00Z`, `api.get` pending → "Menyular tayyorlanmoqda", no "TAXMINIY MENYU".
  - refetches when the 06:00–09:30 window ends: now `2026-11-30T04:29:00Z`, first response hidden, second normal → advance timers 61 s → `api.get` called twice and "HAQIQIY MENYU" shown.
  - offline with cache: `saveMenu(fullResponse, Date.parse('2026-11-30T03:05:00Z'))`, now `2026-11-30T05:00:00Z`, `api.get` rejects `new Error('Network Error')` → menu shown + "Internet yo'q · 08:05 dagi menyu".
  - stale cache hides yesterday's actual menu: cache with `today '2026-11-27'` and actual present, now `2026-11-28T05:00:00Z` (Saturday), `api.get` rejects → no "HAQIQIY MENYU"; estimate shown.
  - error without cache → "Ma'lumotni yuklab bo'lmadi".
  - tab: render `MainTabs` inside a `NavigationContainer` → tab labels in order "Bosh", "Menyu", "Davomat", "Xabarlar", "Profil" (extend the existing MainTabs test if present).
- [ ] **Step 2: Run** — `npx jest __tests__/screens/MenuScreen.test.tsx` → FAIL.
- [ ] **Step 3: Implement** screen, tab, version bump.
- [ ] **Step 4: Run** the whole suite `npx jest` → all PASS; `npx tsc --noEmit` → exit 0.
- [ ] **Step 5: Commit** — `feat(menu): Menyu tab with actual and estimated menus` (body notes version 1.3.0 / 6).
