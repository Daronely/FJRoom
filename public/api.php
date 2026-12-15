<?php
declare(strict_types=1);
use function hash_equals as matches;
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$root = dirname(__DIR__);
require $root.'/src/Storage.php';
require $root.'/src/Region.php';
require $root.'/src/Rooms.php';
require $root.'/src/Accounts.php';
require $root.'/src/Site.php';
require $root.'/src/Manager.php';
require $root.'/src/Community.php';

function dispatch(string $root): array
{
    $cfg = require $root.'/config/local.php';
    $origin = $cfg['origin'];
    $local = preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#D',$origin);
    if (!$local && !str_starts_with($origin,'https://')) throw new Failure(503,'config');
    $cookie = $local ? 'fjdev' : '__Host-fjroom';
    $token = $_COOKIE[$cookie] ?? '';
    $valid = is_string($token) && preg_match('/^[a-f0-9]{64}$/D',$token);
    $method = $_SERVER['REQUEST_METHOD'];
    $addr = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if ($method==='GET') {
        if (!$valid) {
            $token = bin2hex(random_bytes(32));
            setcookie($cookie,$token,['path'=>'/','secure'=>!$local,'httponly'=>true,'samesite'=>'Strict']);
        }
        $db = new Storage($cfg['database']);
        $db->limit('bootstrap'.$addr,120);
        $ice=$cfg['ice'];
        // Optional coturn REST configuration. Only temporary credentials reach browsers.
        if (!empty($cfg['turn']['secret']) && !empty($cfg['turn']['urls'])) {
            $username=(time()+21600).':'.bin2hex(random_bytes(8));
            $ice[]=['urls'=>$cfg['turn']['urls'],'username'=>$username,
                'credential'=>base64_encode(hash_hmac('sha1',$username,$cfg['turn']['secret'],true))];
        }
        return ['csrf'=>hash_hmac('sha256','fjroom-v1',$token),'ice'=>$ice,'persianRegion'=>persianRegion($addr),'site'=>Site::options($db)];
    }
    if ($method!=='POST' || !$valid || ($_SERVER['HTTP_ORIGIN']??'')!==$origin ||
        !matches(hash_hmac('sha256','fjroom-v1',$token),$_SERVER['HTTP_X_FJ_CSRF']??'')) {
        throw new Failure(403,'session');
    }
    if (explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json') throw new Failure(415,'invalid');
    $raw=file_get_contents('php://input', false, null, 0, 65537);
    if (strlen($raw)>65536) throw new Failure(413,'invalid');
    $data=json_decode($raw,true,10,JSON_THROW_ON_ERROR);
    if (!is_array($data)) throw new Failure(422,'invalid');
    $action=field($data,'action',10);
    $db=new Storage($cfg['database']);
    $session=hash('sha256',$token);
    $account = new Accounts($db,$cfg,$session,(bool)$local,$addr);
    if (in_array($action,['email','verify','account','profile','usage','clear','logout','delete'],true)) {
        return $account->handle($action,$data);
    }
    if ($action==='quote' || $action==='catalog') {
        $db->limit('quote'.$session,40);
        return $action==='catalog' ? Site::options($db) : Site::quote($db,$data);
    }
    if ($action==='moderate') $data['_account']=$account->current();
    if ($action==='manager') return Manager::handle($db,$data,(bool)$local,$addr);
    if (in_array($action,['available','inviteUser','friends','friend','directory','cover','saved','forget'],true)) {
        $db->limit('social'.$session,60);
        if ($action==='friend'||$action==='inviteUser') $db->limit('requests'.$session,20);
        $data['_browser']=$session;
        return (new Community($db,$account->current()))->handle($action,$data);
    }
    $rooms=new Rooms($db,$cfg,$session);
    if ($action==='create' || $action==='join') {
        $db->limit('admit'.$addr,40);
        $db->limit('admit'.$session,12);
        $info = $rooms->enter($data,$action==='create',$account->current());
        // Saving history is optional and must never strand a successful admission.
        try {
            $account->record($info);
        } catch (Throwable) {
            $info['historySkipped'] = true;
        }
        return $info;
    }
    if (!empty($data['out']) || $action!=='sync' || !empty($data['ack'])) {
        $db->limit('write'.$session,100);
    }
    return $rooms->handle($action,$data);
}

try {
    echo json_encode(dispatch($root),JSON_THROW_ON_ERROR);
} catch (Failure $e) {
    http_response_code($e->getCode());
    echo json_encode(['error'=>$e->getMessage()]);
} catch (JsonException) {
    http_response_code(400);
    echo '{"error":"invalid"}';
} catch (Throwable) {
    http_response_code(503);
    echo '{"error":"unavailable"}';
}
