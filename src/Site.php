<?php
declare(strict_types=1);

final class Site
{
    public const LIFETIME=253402300799;
    private const TERMS=[1,3,6,12,-1];
    private const DEFAULTS=[
        'prices'=>[1=>50000,3=>130000,6=>200000,12=>350000,-1=>1200000],
        'rate'=>300000, 'nameFa'=>'امیرعلی قدوسی', 'nameEn'=>'Amirali Ghoddousi',
        'bioFa'=>'برنامه‌نویس خودآموخته از ایران. با لینوکس کار می‌کنم، بک‌اند می‌نویسم و برای فارسی‌زبان‌ها ابزار می‌سازم.',
        'bioEn'=>'Self-taught developer from Iran. I work with Linux and build backend services and tools for Persian speakers.',
        'workFa'=>'سازندهٔ FJRoom و JarOS، با مشارکت در توسعهٔ کامپایلر jsii در AWS.',
        'workEn'=>'I built FJRoom and JarOS and contributed fixes to the AWS jsii compiler.',
        'github'=>'https://github.com/Daronely', 'instagram'=>'https://instagram.com/daronelydev',
        'telegram'=>'https://t.me/daronelydev', 'resume'=>'https://daronely.jx3.ir/', 'web'=>'https://jx3.ir',
    ];
    public static function options(Storage $db): array
    {
        $r=$db->run('SELECT revision,payload FROM site_options WHERE id=1')->fetch();
        return $r ? ['revision'=>$r['revision']]+json_decode($r['payload'],true,8,JSON_THROW_ON_ERROR)+self::DEFAULTS :
            ['revision'=>0]+self::DEFAULTS;
    }
    private static function code(array $data): string
    {
        $code=strtoupper(trim(field($data,'coupon',32)));
        if (!preg_match('/^[A-Z0-9_-]{3,24}$/D',$code)) throw new Failure(422,'coupon');
        return $code;
    }
    public static function quote(Storage $db, array $data): array
    {
        $term=$data['months']??null;
        if (!in_array($term,self::TERMS,true)) throw new Failure(422,'invalid');
        $settings=self::options($db);
        $price=$settings['prices'][$term];
        $percent=0;
        $code='';
        if (($data['coupon']??'')!=='') {
            $code=self::code($data);
            $val=$db->run('SELECT percent FROM discounts WHERE code=? AND term IN (0,?) AND (expires=0 OR expires>?)',
                [$code,$term,time()])->fetchColumn();
            if ($val===false) throw new Failure(422,'coupon');
            $percent=(int)$val;
        }
        $net=(int)round($price*(100-$percent)/100);
        return ['price'=>$price,'total'=>$net,'percent'=>$percent,'coupon'=>$code,'months'=>$term,
            'usd'=>(int)round($net*100/$settings['rate']),'rate'=>$settings['rate']];
    }
    public static function manage(Storage $db, string $op, array $data): array
    {
        return $db->transaction(function() use ($db,$op,$data) {
            if ($op==='update') {
                $old=self::options($db);
                if (($data['revision']??null)!==$old['revision']) throw new Failure(409,'changed');
                $new=[];
                foreach (self::TERMS as $term) {
                    $v=$data['prices'][$term]??null;
                    if (!is_int($v) || $v<1 || $v>1000000000) throw new Failure(422,'invalid');
                    $new['prices'][$term]=$v;
                }
                $new['rate']=$data['rate']??null;
                if (!is_int($new['rate']) || $new['rate']<1 || $new['rate']>1000000000) throw new Failure(422,'invalid');
                foreach (['nameFa','nameEn','bioFa','bioEn','workFa','workEn'] as $k) {
                    $new[$k]=trim(field($data,$k,2400,true));
                    if (mb_strlen($new[$k])>(str_starts_with($k,'name')?64:600)) throw new Failure(422,'invalid');
                }
                foreach (['github','instagram','telegram','web','resume'] as $k) {
                    $link=trim(field($data,$k,400,true));
                    if ($link!=='' && (!filter_var($link,FILTER_VALIDATE_URL) || parse_url($link,PHP_URL_SCHEME)!=='https' ||
                        parse_url($link,PHP_URL_USER)!==null)) throw new Failure(422,'invalid');
                    $new[$k]=$link;
                }
                $db->run('INSERT INTO site_options VALUES(1,?,?) ON CONFLICT(id) DO UPDATE
                    SET revision=excluded.revision,payload=excluded.payload',
                    [$old['revision']+1,json_encode($new,JSON_THROW_ON_ERROR)]);
            } elseif ($op==='discount') {
                $code=self::code($data);
                $n=$data['percent']??null;
                $end=$data['expires']??null;
                $term=$data['term']??null;
                if (!is_int($n) || $n<1 || $n>100 || !is_int($end) || ($end!==0 && $end<=time()) ||
                    !in_array($term,[0,...self::TERMS],true)) throw new Failure(422,'invalid');
                $db->run('INSERT INTO discounts VALUES(?,?,?,?) ON CONFLICT(code) DO UPDATE SET
                    percent=excluded.percent,expires=excluded.expires,term=excluded.term',[$code,$n,$end,$term]);
            } elseif ($op==='dropcode') {
                $db->run('DELETE FROM discounts WHERE code=?',[self::code($data)]);
            }
            return ['settings'=>self::options($db),'codes'=>$db->run('SELECT * FROM discounts ORDER BY rowid DESC')->fetchAll()];
        },$op==='settings');
    }
}
