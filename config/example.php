<?php
// Copy to local.php outside the document root. Set this to the exact HTTPS origin.
return [
    'origin' => 'https://voice.example.com',
    // 'mail_from' => 'no-reply@example.com', // Defaults to the origin host.
    'database' => dirname(__DIR__) . '/var/rooms.sqlite',
    'ice' => [['urls' => 'stun:stun.l.google.com:19302']],
    'room_seconds' => 14400,
    'lease_seconds' => 90,
];
