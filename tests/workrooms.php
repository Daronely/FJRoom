<?php
declare(strict_types=1);

require __DIR__.'/../src/Storage.php';
require __DIR__.'/../src/Rooms.php';
require __DIR__.'/../src/Community.php';
$db=new Storage(':memory:');
$config=['room_seconds'=>14400,'lease_seconds'=>90];
foreach (['A','B','C'] as $person) {
    $id=$accounts[$person]=identifier();
    $db->run('INSERT INTO accounts(id,email,name,tag,pro_until) VALUES(?,?,?,?,?)',
        [$id,$person.'@unit.example',$person,strtolower($person),time()+999999]);
    $room[$person]=new Rooms($db,$config,$person);
    $social[$person]=new Community($db,$id);
}
function ensure($ok): void {
    if (!$ok) throw new RuntimeException('Assertion at '.debug_backtrace()[0]['line']);
}
function denied(string $reason,callable $action): void {
    try { $action(); }
    catch (Failure $e) {ensure($e->getMessage()===$reason);return;}
    throw new RuntimeException('Missing failure '.$reason);
}
$base=['client'=>8,'protocol'=>2];
function startRoom(bool $saved=false): array {
    global $base,$room,$accounts;
    $a=$room['A']->enter($base+['name'=>'A','capacity'=>3,'hours'=>$saved?0:2],true,$accounts['A']);
    $b=$room['B']->enter($base+['name'=>'B','code'=>$a['code']],false,$accounts['B']);
    return [$a,$b];
}
[$a,$b]=startRoom();
ensure($room['A']->handle('sync',$a)['peers'][0]['client']===8);
$b['epoch']=$room['B']->handle('resume',['roomAudio'=>true]+$b)['epoch'];
ensure($room['A']->handle('sync',$a)['peers'][0]['client']===9);
$b['epoch']=$room['B']->handle('resume',$b)['epoch'];
ensure($room['A']->handle('sync',$a)['peers'][0]['client']===8);
$trust=['operation'=>'trust','target'=>$b['member']];
denied('host',fn()=>$room['B']->handle('moderate',$trust+$b));
denied('gone',fn()=>$room['A']->handle('moderate',['operation'=>'handoff','target'=>identifier()]+$a));
$x=$room['A']->handle('moderate',$trust+$a);
ensure($x['deputy']===$b['member']);
$room['A']->handle('leave',$a);
$s=$room['B']->handle('sync',$b);
ensure($s['owner'] && !$s['lead'] && $s['deputy']==='');
$room['B']->handle('leave',$b);
[$a,$b]=startRoom();
$room['A']->handle('moderate',['operation'=>'trust','target'=>$b['member']]+$a);
$db->run('UPDATE members SET lease=? WHERE id=?',[time()-1,$a['member']]);
ensure($room['B']->handle('sync',$b)['owner']);
denied('closed',fn()=>$room['A']->handle('sync',$a));
$room['B']->handle('leave',$b);
[$a,$b]=startRoom(true);
$room['A']->handle('moderate',['operation'=>'handoff','target'=>$b['member']]+$a);
ensure(!$room['A']->handle('sync',$a)['owner']);
ensure($room['B']->handle('sync',$b)['owner']);
ensure(count($social['A']->handle('saved',[])['rooms'])===1);
ensure(!$social['B']->handle('saved',[])['rooms']);
$room['B']->handle('leave',$b);
$db->run('UPDATE rooms SET active_at=?',[time()-86300]);
$db->clean();
ensure((int)$db->run('SELECT count(*) FROM rooms')->fetchColumn()===1);
$db->run('UPDATE rooms SET active_at=?',[time()-86401]);
$db->clean();
ensure((int)$db->run('SELECT count(*) FROM rooms')->fetchColumn()===0);
echo "Explicit handoff, successor on exit and lease loss, saved creator and 24-hour expiry passed.\n";

[$a,$b]=startRoom();
$room['B']->handle('report',['target'=>$a['member'],'reason'=>'spam']+$b);
ensure($db->run('SELECT subject FROM reports')->fetchColumn()===$accounts['A']);
denied('invalid',fn()=>$room['A']->handle('report',['target'=>$a['member'],'reason'=>'spam']+$a));
$invite=['_browser'=>'A','tag'=>'c']+$a;
denied('gone',fn()=>$social['A']->handle('inviteUser',$invite));
$social['A']->handle('friend',['tag'=>'c','mode'=>'request']);
$social['C']->handle('friend',['tag'=>'a','mode'=>'accept']);
$social['C']->handle('available',[]);
ensure($social['A']->handle('friends',[])['friends'][0]['online']);
ensure($social['A']->handle('inviteUser',$invite)['sent']);
$list=$social['C']->handle('available',[])['invites'];
ensure(count($list)===1);
$join=['listing'=>$list[0]['id'],'name'=>'C']+$base;
denied('invite',fn()=>$room['B']->enter($join,false,$accounts['B']));
$room['A']->handle('moderate',['operation'=>'rotate']+$a);
denied('invite',fn()=>$room['C']->enter($join,false,$accounts['C']));
$social['A']->handle('inviteUser',$invite);
$c=$room['C']->enter($join,false,$accounts['C']);
ensure(!$social['C']->handle('available',[])['invites']);
$room['C']->handle('leave',$c);
denied('invite',fn()=>$room['C']->enter($join,false,$accounts['C']));
$room['A']->handle('leave',$a);
denied('closed',fn()=>$room['B']->handle('sync',$b));
echo "Report, account-bound direct invitation, rotation and replay checks passed.\n";
