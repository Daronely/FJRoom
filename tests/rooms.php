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

$edit=['operation'=>'configure','member'=>$again['member'],'epoch'=>1,'revision'=>$again['revision'],
    'title'=>'New room','visibility'=>'invite','capacity'=>4,'hours'=>2,'locked'=>false,
    'passwordMode'=>'set','password'=>'local-example'];
expectFailure('pro',fn()=>$owner->handle('moderate',$edit));
$edit['_account']=$host;
$result=$owner->handle('moderate',$edit);
checkRoom($result['capacity']===4 && $result['title']==='New room' && $result['remaining']===7200 &&
    $result['protected']===1 && !$result['permanent'] && $result['code']!==$again['code']);
expectFailure('changed',fn()=>$owner->handle('moderate',$edit));
$join=['name'=>'Guest','password'=>'local-example','protocol'=>2];
expectFailure('invite',fn()=>$friend->enter($join+['code'=>$again['code']],false,$other));
$guest=$friend->enter($join+['code'=>$result['code']],false,$other);
$extra=new Rooms($db,$config,'third');
$extra->enter(['name'=>'Third']+$join+['code'=>$result['code']],false);
$edit['revision']=$result['revision'];
$edit['capacity']=2;
expectFailure('occupied',fn()=>$owner->handle('moderate',$edit));
expectFailure('host',fn()=>$friend->handle('moderate',['member'=>$guest['member'],'_account'=>$other]+$edit));
$db->run('UPDATE accounts SET pro_until=0 WHERE id=?',[$host]);
expectFailure('pro',fn()=>$owner->handle('moderate',$edit));
echo "Live room edits, access, expiry, capacity and revision checks passed.\n";

require __DIR__.'/../src/Site.php';
$catalog=Site::options($db);
foreach ([1=>17,3=>43,6=>67,12=>117,-1=>400] as $months=>$cents) {
    checkRoom(Site::quote($db,['months'=>$months])['usd']===$cents);
}
Site::manage($db,'update',$catalog);
expectFailure('changed',fn()=>Site::manage($db,'update',$catalog));
$coupon=['coupon'=>'BEACH','percent'=>25,'term'=>3,'expires'=>time()+3600];
Site::manage($db,'discount',$coupon);
$quote=Site::quote($db,['months'=>3,'coupon'=>'beach']);
checkRoom($quote['total']===97500 && $quote['usd']===33);
expectFailure('coupon',fn()=>Site::quote($db,['months'=>1]+$coupon));
$db->run('UPDATE discounts SET expires=?',[time()-1]);
expectFailure('coupon',fn()=>Site::quote($db,['months'=>3]+$coupon));
Site::manage($db,'dropcode',$coupon);
checkRoom(!Site::manage($db,'settings',[])['codes']);
echo "Plan prices, discount expiry, rounding and stale edits passed.\n";
