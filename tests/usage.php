<?php
declare(strict_types=1);
require __DIR__.'/../src/Storage.php';
require __DIR__.'/../src/Rooms.php';
require __DIR__.'/../src/Accounts.php';
require __DIR__.'/../src/Region.php';
function verifyEstimate(bool $ok): void {
    if (!$ok) throw new RuntimeException('Usage or region assertion failed');
}
verifyEstimate(persianRegion('2.57.3.0') && persianRegion('2.57.3.255'));
verifyEstimate(persianRegion('2001:790::1'));
verifyEstimate(persianRegion('::ffff:2.57.3.128'));
verifyEstimate(!persianRegion('127.0.0.1') && !persianRegion('::1') && !persianRegion('invalid'));
$db=new Storage(':memory:');
$account=identifier();
$_COOKIE['fjlogin']=identifier();
$tag='abcdef120000';
$db->run('INSERT INTO accounts(id,email,tag) VALUES(?,?,?)',[$account,'fixture@local.example',$tag]);
$db->run('INSERT INTO account_sessions VALUES(?,?,?)',[hash('sha256',$_COOKIE['fjlogin']),$account,time()+90]);
$api=new Accounts($db,[],identifier(),true,'127.0.0.1');
$save=fn($stream,$up,$down)=>$api->handle('usage',['tag'=>$tag,'stream'=>$stream,'uploaded'=>$up,'downloaded'=>$down]);
$a=identifier();$b=identifier();
verifyEstimate($save($a,30,120) === $save($a,30,120));
verifyEstimate($save($a,27,35) === ['uploaded'=>30,'downloaded'=>120]);
$save($b,100,200);
verifyEstimate($save($a,52,155) === ['uploaded'=>152,'downloaded'=>355]);
$api->handle('clear',[]);
verifyEstimate($api->handle('account',[])['user']['uploaded']===152);
$api->handle('delete',[]);
verifyEstimate(!$db->run('SELECT 1 FROM usage_streams')->fetchColumn());
echo "Region boundaries, duplicate and reordered samples, two devices, retention and deletion OK\n";
