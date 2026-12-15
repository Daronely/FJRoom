<?php
declare(strict_types=1);
// Static worker delivery only. No program, stdin or results cross this endpoint.
header('Content-Type: text/javascript; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; connect-src 'none'; script-src 'wasm-unsafe-eval'; worker-src 'none'; base-uri 'none'");
header('Cross-Origin-Resource-Policy: same-origin');
header('Cache-Control: public, max-age=86400');
$worker = match ($_GET['lang'] ?? '') {
    'js' => '/js.min.js',
    'php' => '/php.min.js',
    default => '/python.min.js',
};
readfile(__DIR__.$worker);
