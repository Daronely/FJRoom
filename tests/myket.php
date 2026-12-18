<?php
foreach (['Rooms','Storage','Site','Myket'] as $f) require __DIR__."/../src/$f.php";
function okMyket($value){if (!$value) throw new Exception('assertion failed');}
function deniedMyket($fn){try{$fn();}catch(Failure $e){return;}throw new Exception('accepted invalid');}
$db=new Storage(':memory:');
$db->run("INSERT INTO accounts(id,email,tag) VALUES ('u','u@example.com','abc'),('v','v@example.com','def')");
$key=openssl_pkey_new(['private_key_bits'=>2048]);
$pub=preg_replace('/-----[^-]+-----|\s/','',openssl_pkey_get_details($key)['key']);
okMyket(openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n".chunk_split(Myket::KEY,64,"\n")."-----END PUBLIC KEY-----\n")!==false);
$state=0;
$verify=function()use(&$state){return ['purchaseState'=>$state];};
$s=new Myket($db,'u',$verify,$pub);
$other=new Myket($db,'v',$verify,$pub);
deniedMyket(fn()=>$s->order('5'));
$until=time();
foreach(Myket::SKUS as $sku){
    $raw=json_encode(['packageName'=>Myket::PACKAGE,'developerPayload'=>$s->order($sku)['payload'],'productId'=>$sku,'purchaseToken'=>bin2hex(random_bytes(20)),'purchaseState'=>0]);
    openssl_sign($raw,$sig,$key,OPENSSL_ALGO_SHA1);
    $sig=base64_encode($sig);
    deniedMyket(fn()=>$s->deliver($raw.' ',$sig));
    deniedMyket(fn()=>$other->deliver($raw,$sig));
    $state=1;
    deniedMyket(fn()=>$s->deliver($raw,$sig));
    $state=0;
    for ($i=0;$i<2;$i++) okMyket($s->deliver($raw,$sig)['consume']===($sku!=='20'));
    $until=$sku==='20'?Site::LIFETIME:$until+2592000*(int)$sku;
    okMyket(abs($db->run("SELECT pro_until FROM accounts WHERE id='u'")->fetchColumn()-$until)<2);
}
okMyket($db->run("SELECT version FROM accounts WHERE id='u'")->fetchColumn()===6);
echo "Myket grants, lifetime, duplicate receipts, forged signatures, owner and provider rejection passed\n";
