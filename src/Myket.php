<?php
declare(strict_types=1);

final class Myket
{
    const KEY='MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCPZOdws6A8wJkHhkHQvG0QVwqex1n5nAyN36pFL4W8UVKuyYvDX/SXW9y4IIs2B+716zf1yhnf6SjB+odjaSTTnv7qiVpQ3Hm03pGfFYFIb82a0N/NGC+bskKIGo86FuMvGQKOdgB2YIs2em6zyWhWLCRaen1WPcxGtkLCBi2BiQIDAQAB';
    const SKUS=['1','3','6','12','20'];
    const PACKAGE='ir.jx3.fjroom';
    public function __construct(private Storage $db, private string $id, private Closure $verify,private string $key=self::KEY) {}

    public function order(string $sku): array {
        if (!in_array($sku,self::SKUS,true)) throw new Failure(422,'sku');
        $db=$this->db;
        $db->run('CREATE TABLE IF NOT EXISTS myket_orders(payload TEXT PRIMARY KEY, buyer TEXT, sku TEXT, created INTEGER, receipt TEXT UNIQUE)');
        $db->run('DELETE FROM myket_orders WHERE receipt IS NULL AND created<?',[time()-31536000]);
        $payload=bin2hex(random_bytes(24));
        $db->run('INSERT INTO myket_orders VALUES(?,?,?,?,NULL)',[$payload,$this->id,$sku,time()]);
        return ['payload'=>$payload];
    }

    public function deliver(string $raw,string $signature): array {
        $key="-----BEGIN PUBLIC KEY-----\n".chunk_split($this->key,64,"\n")."-----END PUBLIC KEY-----\n";
        if (openssl_verify($raw,base64_decode($signature,true)?:'', $key,OPENSSL_ALGO_SHA1)!==1)
            throw new Failure(403,'signature');
        $r=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
        $sku=$r['productId']??null;
        $token=$r['purchaseToken']??$r['token']??null;
        $payload=$r['developerPayload']??null;
        if (!in_array($sku,self::SKUS,true)||($r['packageName']??null)!==self::PACKAGE ||
            ($r['purchaseState']??null)!==0 || !is_string($payload)||!is_string($token)||!$token)
            throw new Failure(422,'receipt');
        $db=$this->db;
        $hash=hash('sha256',$token);
        $check=function()use($db,$payload,$sku,$hash){
            $row=$db->run('SELECT receipt FROM myket_orders WHERE buyer=? AND payload=? AND sku=?',[$this->id,$payload,$sku])->fetch();
            if (!$row || ($row['receipt']!==null && $row['receipt']!==$hash)) throw new Failure(403,'owner');
            return $row['receipt']!==null;
        };
        if (!$check()) {
            $v=($this->verify)($sku,$token);
            if (($v['purchaseState']??null)!==0 || ($v['consumptionState']??0)!==0 ||
                ($v['developerPayload']??$payload)!==$payload || ($v['productId']??$sku)!==$sku ||
                ($v['packageName']??self::PACKAGE)!==self::PACKAGE) throw new Failure(403,'verification');
            $db->transaction(function()use($db,$sku,$check,$payload,$hash){
                if ($check()) return;
                $db->run('UPDATE myket_orders SET receipt=? WHERE payload=?',[$hash,$payload]);
                $until=$db->run('SELECT pro_until FROM accounts WHERE id=?',[$this->id])->fetchColumn();
                if ($until===false) throw new Failure(403,'owner');
                $end=$sku==='20'?Site::LIFETIME:min(Site::LIFETIME,max(time(),(int)$until)+2592000*(int)$sku);
                $db->run('UPDATE accounts SET pro_until=?,version=version+1 WHERE id=?',[$end,$this->id]);
                $db->run('UPDATE rooms SET expires=? WHERE permanent=1 AND creator=? AND expires>?',
                    [$end,$this->id,time()]);
            });
        }
        return ['paid'=>true,'consume'=>$sku!=='20'];
    }
}
