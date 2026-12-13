<?php
// Copy to local.php outside the document root. Set this to the exact HTTPS origin.
return [
    'origin' => 'https://fj.jx3.ir',
    'database' => dirname(__DIR__) . '/var/rooms.sqlite',
    'ice' => [['urls' => 'stun:stun.l.google.com:19302']],
    'room_seconds' => 14400,
    'lease_seconds' => 90,
];
