<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
            \App\Http\Middleware\CountRequests::class,
        ]);

        $middleware->alias([
            'mobile' => \App\Http\Middleware\EnsureMobileDevice::class,
            'role' => \App\Http\Middleware\EnsureRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            // capture/* = อัปโหลดจากกล้องในแอป, notifications* = กล่องข้อความใน header (axios) → error เป็น JSON
            fn (Request $request) => $request->is('api/*') || $request->is('capture/*')
                || ($request->is('notifications', 'notifications/*') && $request->expectsJson()),
        );
    })->create();
