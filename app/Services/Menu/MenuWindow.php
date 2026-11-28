<?php

namespace App\Services\Menu;

use Carbon\Carbon;

/**
 * Pure helper for the mobile menu hide window and delivery estimate date.
 *
 * Hide window: Mon–Fri, hour:minute in [HIDE_FROM, HIDE_UNTIL) in Asia/Tashkent.
 * Weekends are never hidden.
 */
class MenuWindow
{
    public const TIMEZONE = 'Asia/Tashkent';
    public const HIDE_FROM = '06:00';
    public const HIDE_UNTIL = '09:30';

    /**
     * True when $now falls inside the Mon–Fri hide window in Asia/Tashkent.
     */
    public function isHidden(Carbon $now): bool
    {
        $local = $now->copy()->setTimezone(self::TIMEZONE);

        if ($local->dayOfWeekIso > 5) {
            return false;
        }

        $time = $local->format('H:i');

        return $time >= self::HIDE_FROM && $time < self::HIDE_UNTIL;
    }

    /**
     * Current date in Asia/Tashkent, at 00:00 local time.
     */
    public function today(Carbon $now): Carbon
    {
        return $now->copy()->setTimezone(self::TIMEZONE)->startOfDay();
    }

    /**
     * Estimated date for the menu.
     * - Opened today: next weekday after $today.
     * - Not opened and $today is Mon–Fri: $today.
     * - Not opened and $today is a weekend: next Monday.
     */
    public function estimateDate(Carbon $today, bool $dayOpened): Carbon
    {
        $date = $today->copy()->setTimezone(self::TIMEZONE)->startOfDay();

        if ($dayOpened) {
            $date->addDay();
        }

        while ($date->dayOfWeekIso > 5) {
            $date->addDay();
        }

        return $date;
    }
}
