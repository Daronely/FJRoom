<?php
declare(strict_types=1);
require __DIR__.'/../src/Storage.php';
require __DIR__.'/../src/Rooms.php';
$db = new Storage(':memory:');
function verifyRole(bool $value): void {
    if (!$value) throw new RuntimeException('Unexpected audio permissions at '.debug_backtrace()[0]['line']);
}
function rejected(string $message, callable $fn): void {
    try { $fn(); }
    catch (Failure $e) { verifyRole($e->getMessage()===$message); return; }
    throw new RuntimeException('Expected '.$message);
}
$cfg=['room_seconds'=>14400,'lease_seconds'=>90];
foreach (['Host','One','Two'] as $name) {
    $api[$name]=new Rooms($db,$cfg,$name);
    $people[$name]=$api[$name]->enter(['name'=>$name,'protocol'=>2,'client'=>8,'capacity'=>3,
        'audioRoles'=>true,'roomAudio'=>true,'code'=>$people['Host']['code']??''],$name==='Host');
}
$host=$people['Host'];
$one=$people['One'];
$two=$people['Two'];
$rights=['operation'=>'audio','target'=>$one['member'],'musicRole'=>2,'fxLocked'=>true,'micLocked'=>true];
rejected('host',fn()=>$api['One']->handle('moderate',$rights+$one));
rejected('gone',fn()=>$api['Host']->handle('moderate',['target'=>$host['member']]+$rights+$host));
rejected('invalid',fn()=>$api['Host']->handle('moderate',['musicRole'=>3]+$rights+$host));
$reply=$api['Host']->handle('moderate',$rights+$host);
verifyRole($reply['dj']===$one['member']);
rejected('changed',fn()=>$api['Host']->handle('moderate',$rights+$host));
$state=$api['One']->handle('resume',['audioRoles'=>true,'roomAudio'=>true]+$one);
verifyRole($state['micLocked']===1 && $state['fxLocked']===1 && $state['musicRole']===2);
$host['revision']=$reply['revision'];
$reply=$api['Host']->handle('moderate',['target'=>$two['member']]+$rights+$host);
verifyRole($reply['dj']===$two['member']);
$one['epoch']=$state['epoch'];
verifyRole($api['One']->handle('sync',$one)['musicRole']===0);
$host['revision']=$reply['revision'];
$api['Host']->handle('moderate',['operation'=>'handoff','target'=>$one['member']]+$host);
$state=$api['One']->handle('sync',$one);
verifyRole($state['owner'] && !$state['micLocked'] && !$state['fxLocked'] && !$state['dj']);
verifyRole($api['Two']->handle('sync',$two)['musicRole']===0);
echo "Audio permissions, stale writes, privilege boundaries, reconnects, DJ replacement and handoff OK\n";
