<?php
declare(strict_types=1);

final class Manager
{
    public static function handle(Storage $db, array $data, bool $local, string $address): array
    {
        $path=dirname(__DIR__).'/config/admin.php';
        if (!is_file($path)) throw new Failure(503,'disabled');
        $cfg=require $path;
        $action=field($data,'operation',12);
        $cookie=$local?'fjmanager':'__Host-fjmanager';
        $now=time();
        $revision=hash('sha256',$cfg['hash']);
        $options=['secure'=>!$local,'httponly'=>true,'samesite'=>'Strict','path'=>'/'];
        $digest=hash('sha256',$_COOKIE[$cookie]??'');
        if ($action==='login') {
            $db->limit('manager-auth'.$address,5,900);
            $db->limit('manager-login',50,900);
            if (!password_verify(field($data,'password',96),$cfg['hash']) ||
                !hash_equals($cfg['name'],field($data,'name',60))) throw new Failure(403,'login');
            $token=bin2hex(random_bytes(32));
            $db->run('DELETE FROM manager_sessions WHERE digest=? OR expires<=?',[$digest,$now]);
            $db->run('INSERT INTO manager_sessions VALUES(?,?,?)',[hash('sha256',$token),$now+1800,$revision]);
            setcookie($cookie,$token,$options+['expires'=>$now+1800]);
            return ['ok'=>true];
        }
        if (!$db->run('SELECT 1 FROM manager_sessions WHERE digest=? AND expires>? AND revision=?',
            [$digest,$now,$revision])->fetchColumn()) throw new Failure(401,'login');
        if ($action==='logout') {
            $db->run('DELETE FROM manager_sessions WHERE digest=?',[$digest]);
            setcookie($cookie,'',$options+['expires'=>$now-1]);
            return ['ok'=>true];
        }
        if (in_array($action,['settings','update','discount','dropcode'],true)) return Site::manage($db,$action,$data);
        if ($action==='reports') {
            return ['reports'=>$db->run('SELECT r.id,r.label,a.tag,r.reason,r.created FROM reports r
                LEFT JOIN accounts a ON r.subject=a.id WHERE r.created>? ORDER BY r.created DESC LIMIT 100',[time()-30*86400])->fetchAll()];
        }
        if ($action==='resolve') {
            $db->run('DELETE FROM reports WHERE id=?',[(int)($data['id']??0)]);
            return ['ok'=>true];
        }
        if ($action==='list') {
            $q=strtolower(trim(field($data,'query',254,true)));
            $page=$data['page']??0;
            if (!is_int($page) || $page<0 || $page>10000) throw new Failure(422,'invalid');
            $rows=$db->run('SELECT email,name,tag,pro_until FROM accounts
                WHERE instr(email,?) OR instr(tag,?) OR instr(lower(name),?)
                ORDER BY rowid DESC LIMIT 26 OFFSET '.($page*25),[$q,$q,$q])->fetchAll();
            return ['users'=>array_slice($rows,0,25),'more'=>count($rows)>25];
        }
        if ($action!=='plan') throw new Failure(422,'invalid');
        $months=$data['months']??null;
        if (!in_array($months,[-1,0,1,3,6,12],true)) throw new Failure(422,'invalid');
        $tag=field($data,'tag',12);
        return $db->transaction(function () use ($db,$tag,$months,$data,$now) {
            $account=$db->run('SELECT id,pro_until FROM accounts WHERE tag=?',[$tag])->fetch();
            if (!$account || $account['pro_until']!==($data['previous']??null)) throw new Failure(409,'changed');
            if ($account['pro_until']===Site::LIFETIME && $months>0) throw new Failure(409,'changed');
            $until=$months===-1?Site::LIFETIME:($months?max($now,$account['pro_until'])+2592000*$months:0);
            $db->run('UPDATE accounts SET pro_until=?,version=version+1 WHERE id=?',[$until,$account['id']]);
            $db->run('UPDATE rooms SET expires=? WHERE permanent=1 AND creator=? AND expires>?',
                [$until,$account['id'],$now]);
            return ['ok'=>true,'until'=>$until];
        });
    }
}
