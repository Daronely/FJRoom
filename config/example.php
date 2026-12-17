<?php
// Copy to local.php outside the document root. Set this to the exact HTTPS origin.
return [
    'origin' => 'https://voice.example.com',
    // 'mail_from' => 'no-reply@example.com', // Use an authorized mailbox. Also used for the sendmail envelope on Unix.
    'database' => dirname(__DIR__) . '/var/rooms.sqlite',
    'ice' => [['urls' => 'stun:stun.l.google.com:19302']],
    // Optional coturn REST credentials. Keep the shared secret in the private environment.
    // 'turn' => ['urls'=>['turns:relay.example.com:443?transport=tcp'], 'secret'=>getenv('FJ_TURN_SECRET')],
    'room_seconds' => 14400,
    'lease_seconds' => 90,
];
