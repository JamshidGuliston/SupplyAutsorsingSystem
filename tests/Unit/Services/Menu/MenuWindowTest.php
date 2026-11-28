<?php

namespace Tests\Unit\Services\Menu;

use App\Services\Menu\MenuWindow;
use Carbon\Carbon;
use Tests\TestCase;

class MenuWindowTest extends TestCase
{
    private MenuWindow $window;

    protected function setUp(): void
    {
        parent::setUp();
        $this->window = new MenuWindow();
    }

    public function test_hidden_window_edges(): void
    {
        $this->assertFalse($this->window->isHidden(Carbon::parse('2026-11-30 05:59:00', 'Asia/Tashkent')));
        $this->assertTrue($this->window->isHidden(Carbon::parse('2026-11-30 06:00:00', 'Asia/Tashkent')));
        $this->assertTrue($this->window->isHidden(Carbon::parse('2026-11-30 09:29:00', 'Asia/Tashkent')));
        $this->assertFalse($this->window->isHidden(Carbon::parse('2026-11-30 09:30:00', 'Asia/Tashkent')));
    }

    public function test_weekend_is_never_hidden(): void
    {
        $this->assertFalse($this->window->isHidden(Carbon::parse('2026-11-28 07:00:00', 'Asia/Tashkent')));
        $this->assertFalse($this->window->isHidden(Carbon::parse('2026-11-29 08:00:00', 'Asia/Tashkent')));
    }

    public function test_estimate_date(): void
    {
        $cases = [
            ['2026-11-28', false, '2026-11-30'], // Sat, not opened -> next Monday
            ['2026-11-29', false, '2026-11-30'], // Sun, not opened -> next Monday
            ['2026-11-30', false, '2026-11-30'], // Mon, not opened -> today
            ['2026-11-30', true, '2026-12-01'],  // Mon, opened -> next weekday
            ['2026-11-27', true, '2026-11-30'],  // Fri, opened -> next Monday
        ];

        foreach ($cases as [$day, $opened, $expected]) {
            $today = Carbon::parse($day, 'Asia/Tashkent');
            $this->assertSame(
                $expected,
                $this->window->estimateDate($today, $opened)->toDateString(),
                "day={$day} opened=" . var_export($opened, true)
            );
        }
    }

    public function test_today_uses_tashkent_date(): void
    {
        // 2026-11-29 20:30 UTC is 2026-11-30 01:30 in Asia/Tashkent (UTC+5)
        $now = Carbon::parse('2026-11-29 20:30:00', 'UTC');
        $this->assertSame('2026-11-30', $this->window->today($now)->toDateString());
    }
}
