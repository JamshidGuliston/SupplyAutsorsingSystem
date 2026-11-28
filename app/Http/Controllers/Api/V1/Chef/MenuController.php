<?php

namespace App\Http\Controllers\Api\V1\Chef;

use App\Http\Controllers\Controller;
use App\Services\Menu\ChefMenuService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MenuController extends Controller
{
    public function __construct(private ChefMenuService $svc) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->svc->getMenu($request->user(), Carbon::now()));
    }
}
