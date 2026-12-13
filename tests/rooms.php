<?php
declare(strict_types=1);

require __DIR__.'/../src/Storage.php';
require __DIR__.'/../src/Rooms.php';
require __DIR__.'/../src/Community.php';

function checkRoom(bool $ok): void {
    if (!$ok) throw new RuntimeException('Room policy mismatch');
}
function expectFailure(string $label, callable $operation): void {
    try { $operation(); }
    catch (Failure $error) { checkRoom($error->getMessage()===$label);return; }
    throw new RuntimeException('Missing '.$label);
}
$db=new Storage(':memory:');
$config=['room_seconds'=>14400,'lease_seconds'=>90];
$users=$rooms=$people=[];
foreach (['Owner','Friend','Visitor'] as $name) {
    $id=identifier();
    $users[$name]=$id;
    $people[$name]=new Community($db,$id);
    $rooms[$name]=new Rooms($db,$config,$name);
    $db->run('INSERT INTO accounts(id,email,name,tag,pro_until) VALUES(?,?,?,?,?)',
       [$id,$name.'@local.example',$name,strtolower($name),$name==='Owner'?time()+86400:0]);
}
$owner=$rooms['Owner'];
$friend=$rooms['Friend'];
$host=$users['Owner'];
$visitor=$users['Visitor'];
$other=$users['Friend'];
$invite=$owner->enter(['name'=>'Owner','hours'=>1,'title'=>'One','visibility'=>'friends'],true,$host);
checkRoom($invite['remaining']===3600);
$menu=fn(string $name)=>$people[$name]->handle('directory',['_browser'=>$name])['rooms'];
checkRoom(!$menu('Friend'));
$join=['name'=>'Guest','code'=>$invite['code']];
expectFailure('friendsOnly',fn()=>$friend->enter($join,false,$other));
$people['Owner']->handle('friend',['tag'=>'friend','mode'=>'request']);
checkRoom(!$menu('Friend'));
$people['Friend']->handle('friend',['tag'=>'owner','mode'=>'accept']);
$rooms['Visitor']->enter(['name'=>'Visitor','visibility'=>'public','title'=>'Two'],true,$visitor);
checkRoom($menu('Friend')[0]['title']==='One' && count($menu('Friend'))===2);
checkRoom($menu('Visitor')[0]['title']==='Two' && count($menu('Visitor'))===1);
checkRoom($friend->enter($join,false,$other)['capacity']===2);
$owner->handle('leave',['member'=>$invite['member'],'epoch'=>1]);
expectFailure('pro',fn()=>$friend->enter(['name'=>'Friend','hours'=>0],true,$other));
expectFailure('pro',fn()=>$friend->enter(['name'=>'Friend','capacity'=>6],true,$other));
$x=$owner->enter(['name'=>'Owner','capacity'=>6,'hours'=>0,'title'=>'Repeat'],true,$host);
$roomId=$people['Owner']->handle('saved',[])['rooms'][0]['id'];
$owner->handle('leave',['member'=>$x['member'],'epoch'=>1]);
checkRoom(!$people['Owner']->handle('saved',[])['rooms'][0]['active']);
$again=$owner->enter(['name'=>'Owner','saved'=>$roomId],true,$host);
checkRoom($again['capacity']===6 && $again['title']==='Repeat' && $again['code']!==$x['code']);
echo "Friend access, sorting, one-hour expiry, Pro capacity and reopening passed.\n";
