<?php
declare(strict_types=1);

// Upgrade a disposable phase-one room with an invitation and a queued signal.
require __DIR__.'/../src/Storage.php';
require __DIR__.'/../src/Rooms.php';

function check(bool $condition): void
{
    if (!$condition) throw new RuntimeException('Upgrade regression');
}

$file = tempnam(sys_get_temp_dir(), 'fj-upgrade-');
if (!$file) throw new RuntimeException('Temporary storage unavailable');
try {
    $old = new PDO('sqlite:'.$file);
    $old->exec(file_get_contents(__DIR__.'/../migrations/001.sql'));
    $invite = identifier();
    $old->prepare("INSERT INTO rooms VALUES ('room',?,NULL,?)")->execute([hash('sha256',$invite),time()+600]);
    $old->prepare("INSERT INTO members VALUES ('a','room','s1','Host','host',1,1,?),
        ('b','room','s2','Guest','guest',0,1,?)")->execute([time()+85,time()+85]);
    $old->prepare("INSERT INTO signals VALUES (1,'a','b','msg','{}',?)")->execute([time()+45]);
    unset($old);
    $db = new Storage($file);
    check((int)$db->run('PRAGMA user_version')->fetchColumn() === 4);
    $rooms = new Rooms($db,['lease_seconds'=>90],'s2');
    $guest = ['member'=>'b','epoch'=>1];
    $state = $rooms->handle('sync',$guest);
    check($state['capacity']===2 && $state['locked']===0 && $state['peers'][0]['id']==='a');
    check($state['signals'][0]['payload']==='{}');
    $rooms->handle('leave',$guest);
    $new = $rooms->enter(['name'=>'Guest','code'=>$invite],false);
    check($new['capacity']===2 && !$new['owner']);
    $host = new Rooms($db,['lease_seconds'=>90],'s1');
    $locked = $host->handle('moderate',['member'=>'a','epoch'=>1,'revision'=>1,'operation'=>'lock']);
    check($locked['locked']===1 && $locked['capacity']===2);
    $host->handle('leave',['member'=>'a','epoch'=>1]);
    check((int)$db->run('SELECT COUNT(*) FROM room_policy')->fetchColumn()===0);
    echo "Upgrade preserved a two-person room, invitation, participants and queued signal.\n";
} finally {
    unset($old,$host,$rooms,$db);
    unlink($file);
}
