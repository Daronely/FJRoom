<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Cache-Control: no-store');
header('Content-Type: application/json');
$root=dirname(__DIR__);
foreach(['Storage','Rooms','Site','Myket'] as $file) require "$root/src/$file.php";
try {
    $cfg=require "$root/config/local.php";
    $cookie=$_COOKIE['__Host-fjroom']??'';
    if ($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['HTTP_ORIGIN']??'')!==$cfg['origin']||
        !is_string($cookie)||!preg_match('/^[a-f0-9]{64}$/D',$cookie)||
        !hash_equals(hash_hmac('sha256','fjroom-v1',$cookie),$_SERVER['HTTP_X_FJ_CSRF']??'')) throw new Failure(403,'session');
    $db=new Storage($cfg['database']);
    $id=$db->run('SELECT account FROM account_sessions WHERE digest=? AND expires>?',[hash('sha256',$cookie),time()])->fetchColumn();
    if (!$id) throw new Failure(403,'login');
    $db->limit('myket'.$id,40);
    $data=json_decode(file_get_contents('php://input',false,null,0,16384),true,6,JSON_THROW_ON_ERROR);
    $shop=new Myket($db,$id,static function($sku,$token)use($root){
        $api=trim(file_get_contents("$root/config/myket.secret"));
        $url='https://developer.myket.ir/api/partners/applications/'.Myket::PACKAGE."/purchases/products/$sku/verify";
        $ch=curl_init($url);
        curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,
          CURLOPT_HTTPHEADER=>['Content-Type: application/json','X-Access-Token: '.$api],
          CURLOPT_POSTFIELDS=>json_encode(['tokenId'=>$token])]);
        $body=curl_exec($ch);
        if (curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200) throw new Failure(503,'verify');
        return json_decode($body,true,10,JSON_THROW_ON_ERROR);
    });
    $result=isset($data['sku'])?$shop->order($data['sku']):$shop->deliver($data['raw'],$data['signature']);
    if (!empty($result['consume'])) {
        // A subscription product is consumable only once its entitlement is committed.
        // Replaying the receipt retries cleanup without extending Pro a second time.
        $r=json_decode($data['raw'],true);
        $token=rawurlencode($r['purchaseToken']??$r['token']);
        $url='https://developer.myket.ir/api/partners/applications/'.Myket::PACKAGE.'/purchases/products/'.$r['productId'].'/tokens/'.$token.'/consume';
        $ch=curl_init($url);
        curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>12,CURLOPT_CUSTOMREQUEST=>'PUT',
            CURLOPT_HTTPHEADER=>['Content-Type: application/json','X-Access-Token: '.trim(file_get_contents("$root/config/myket.secret"))]]);
        $body=curl_exec($ch);
        $result['pending']=!str_contains((string)$body,'SkuAlreadyConsumed') &&
            (json_decode((string)$body,true)['messageCode']??'')!=='Successful';
    }
    echo json_encode($result);
} catch(Throwable $e) {
    http_response_code($e instanceof Failure?403:503);
    echo '{"error":true}';
}
