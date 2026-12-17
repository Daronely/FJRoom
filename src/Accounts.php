<?php
declare(strict_types=1);

final class Accounts
{
    private string $cookie;
    private string $digest;

    public function __construct(
        private Storage $db,
        private array $cfg,
        private string $browser,
        private bool $local,
        private string $address
    ) {
        $this->cookie = $local ? 'fjlogin' : '__Host-fjlogin';
        $this->digest = hash('sha256', $_COOKIE[$this->cookie] ?? '');
    }

    public function handle(string $action, array $data): array
    {
        $this->db->limit('account'.$this->browser, 40);
        if ($action === 'email') return $this->send($data);
        if ($action === 'verify') return $this->verify($data);
        if ($action === 'account') {
            if (random_int(0, 9) === 0) $this->cleanup();
            return $this->details();
        }
        if ($action === 'logout') {
            $this->db->run('DELETE FROM account_sessions WHERE digest=?',[$this->digest]);
            $this->setLogin('',0);
            return ['user'=>null];
        }
        $id = $this->current();
        if (!$id) throw new Failure(401,'signedOut');
        if ($action === 'usage') return $this->usage($id,$data);
        if ($action === 'clear') {
            $this->db->run('DELETE FROM recent_calls WHERE account=?',[$id]);
        } elseif ($action === 'delete') {
            $this->db->transaction(function () use ($id) {
                $this->db->run("DELETE FROM rooms WHERE creator=? AND (permanent=1 OR visibility='friends')",[$id]);
                $this->db->run('DELETE FROM accounts WHERE id=?',[$id]);
            });
            $this->setLogin('',0);
            return ['user'=>null];
        } elseif ($action === 'profile') {
            $name = Normalizer::normalize(trim(field($data,'name',150)));
            if ($name===false || !preg_match('/[\p{L}\p{N}]/u',$name) || mb_strlen($name)>30 ||
                !preg_match('/^[\p{L}\p{N}\p{M} ._\x{200C}-]+$/uD',$name)) throw new Failure(422,'name');
            // Only a small, fixed-size JPEG thumbnail can be stored. It is returned as JSON to this user.
            $photo = field($data,'portrait',44000,true);
            if ($photo!=='') {
                $raw = base64_decode($photo,true);
                $size = $raw!==false ? @getimagesizefromstring($raw) : false;
                if (!$size || $size[0]!==160 || $size[1]!==160 || $size[2]!==IMAGETYPE_JPEG) {
                    throw new Failure(422,'portrait');
                }
            }
            $this->db->run('UPDATE accounts SET name=?,portrait=?,version=version+1 WHERE id=?',[$name,$photo,$id]);
        } else throw new Failure(422,'invalid');
        return $this->details();
    }

    // A tab sends cumulative counters. Accept retries and out-of-order updates once.
    private function usage(string $id, array $data): array
    {
        $key=field($data,'stream',32);
        $tag=field($data,'tag',12);
        $up=$data['uploaded']??null;
        $down=$data['downloaded']??null;
        if (!preg_match('/^[0-9a-f]{32}$/D',$key) || !is_int($up) || !is_int($down) ||
            min($up,$down)<0 || max($up,$down)>1099511627776) throw new Failure(422,'invalid');
        return $this->db->transaction(function () use ($id,$key,$tag,$up,$down) {
            $old=$this->db->run('SELECT uploaded,downloaded FROM usage_streams WHERE account=? AND stream=?',
                [$id,$key])->fetch();
            $added=max(0,$up-($old['uploaded']??0));
            $received=max(0,$down-($old['downloaded']??0));
            $changed=$this->db->run('UPDATE accounts SET uploaded=uploaded+?,downloaded=downloaded+?
                WHERE id=? AND tag=?',[$added,$received,$id,$tag]);
            if (!$changed->rowCount()) throw new Failure(401,'signedOut');
            $this->db->run('INSERT INTO usage_streams VALUES (?,?,?,?,?)
                ON CONFLICT(account,stream) DO UPDATE SET uploaded=max(uploaded,excluded.uploaded),
                downloaded=max(downloaded,excluded.downloaded),expires=excluded.expires',
                [$id,$key,$up,$down,time()+7*86400]);
            $this->db->run('DELETE FROM usage_streams WHERE rowid IN
                (SELECT rowid FROM usage_streams WHERE expires<=? LIMIT 40)',[time()]);
            return $this->db->run('SELECT uploaded,downloaded FROM accounts WHERE id=?',[$id])->fetch();
        });
    }

    // Send a single unbroken code in each alternative. Styling adds the spacing.
    private static function signInMail(string $code, bool $english, string $boundary): string
    {
        $lang = $english ? 'en' : 'fa';
        $dir = $english ? 'ltr' : 'rtl';
        $title = $english ? 'Your sign-in code' : 'کد ورود شما';
        $expires = $english ? 'Valid for 10 minutes' : 'تا ۱۰ دقیقه معتبر است';
        $tip = $english
            ? 'Enter this code in the FJRoom window where you requested it. Never share it with anyone.'
            : 'کد را در همان پنجرهٔ FJRoom که درخواست ورود دادی وارد کن. آن را به کسی نده.';
        $ignore = $english
            ? 'Didn’t request a code? You can ignore this email.'
            : 'اگر درخواست ورود ندادی، این پیام را نادیده بگیر.';
        $plain = "FJRoom\r\n\r\n$title\r\n$code\r\n\r\n$expires\r\n$tip\r\n\r\n$ignore";
        $wave = '';
        foreach ([7,15,23,12,6] as $height) {
            $wave .= '<span style="display:inline-block;vertical-align:middle;width:4px;margin:0 2px;'
                .'border-radius:4px;background:#68e8d2;height:'.$height.'px"></span>';
        }
        $html = <<<HTML
<!doctype html>
<html lang="$lang" dir="$dir">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="background:#edf3f8;margin:0;padding:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#edf3f8">
<tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:456px;border:1px solid #d9e4ec;border-radius:24px">
<tr><td dir="ltr" align="center" bgcolor="#102339" style="border-radius:23px 23px 0 0;padding:21px 0;color:#ffffff;font:700 22px Arial,sans-serif">
<span style="vertical-align:middle;font-size:0">$wave</span>&nbsp;<span style="vertical-align:middle">FJRoom</span>
</td></tr>
<tr><td align="center" dir="$dir" style="padding:26px 20px 22px;font-family:Tahoma,Arial,sans-serif;color:#132d44">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.5">$title</h1>
<div style="padding:15px 0;background:#e4f9f4;border:1px solid #b6ece0;border-radius:16px;max-width:322px">
<code dir="ltr" style="display:inline-block;white-space:nowrap;font:bold 34px/1.3 'Courier New',monospace;letter-spacing:6px;padding-left:6px;color:#07534c;user-select:all">$code</code>
</div>
<p style="margin:12px 0 18px;color:#09675d;font-size:13px;font-weight:bold">$expires</p>
<p style="margin:0 auto;max-width:348px;font-size:15px;line-height:1.9">$tip</p>
<p style="margin:20px 0 0;border-top:1px solid #e0e9ef;padding-top:16px;color:#53667b;font-size:13px;line-height:1.8">$ignore</p>
</td></tr></table>
</td></tr></table>
</body></html>
HTML;
        $body = '';
        foreach (['plain'=>$plain,'html'=>$html] as $type=>$part) {
            $body .= "--$boundary\r\nContent-Type: text/$type; charset=UTF-8\r\n"
                ."Content-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($part));
        }
        return $body."--$boundary--\r\n";
    }

    private function send(array $data): array
    {
        $email = strtolower(trim(field($data,'email',254)));
        if (!filter_var($email,FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/',$email)) {
            throw new Failure(422,'email');
        }
        $this->db->limit('mail-ip'.$this->address,12,3600);
        $this->db->limit('mail-browser'.$this->browser,1,60);
        $this->db->limit('mail-box'.$email,4,3600);
        $this->db->limit('mail-total',120,3600);
        $this->cleanup();
        $code = (string)random_int(100000,999999);
        $hash = password_hash($code,PASSWORD_DEFAULT);
        $this->db->run('INSERT OR REPLACE INTO mail_challenges VALUES(?,?,?,5,?)',
            [$this->browser,$email,$hash,time()+600]);
        $host = parse_url($this->cfg['origin'],PHP_URL_HOST);
        $sender = $this->cfg['mail_from'] ?? ($this->local ? 'no-reply@local.example' : 'no-reply@'.$host);
        $english = ($data['lang']??'fa')==='en';
        $subject = $english ? 'FJRoom sign-in code' : '=?UTF-8?B?'.base64_encode('کد ورود به FJRoom').'?=';
        $sent = false;
        try {
            if (function_exists('mail') && filter_var($sender,FILTER_VALIDATE_EMAIL)) {
                $boundary = 'fj_'.bin2hex(random_bytes(16));
                $message = self::signInMail($code,$english,$boundary);
                $headers = [
                    'From'=>'FJRoom <'.$sender.'>',
                    'MIME-Version'=>'1.0',
                    'Content-Type'=>'multipart/alternative; boundary="'.$boundary.'"',
                    'Auto-Submitted'=>'auto-generated',
                ];
                // Align the envelope with the configured mailbox on sendmail hosts.
                // Never pass request data, quoted mailboxes or shell syntax as arguments.
                $params = [];
                if (isset($this->cfg['mail_from']) && PHP_OS_FAMILY !== 'Windows'
                    && preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9._+-]*@([a-zA-Z0-9.-]+)\z/', $sender, $match)) {
                    $headers['Message-ID'] = '<'.bin2hex(random_bytes(16)).'@'.$match[1].'>';
                    $params[] = '-f'.$sender;
                }
                $sent = mail($email,$subject,$message,$headers,...$params);
            }
        } catch (Throwable) {
            $sent = false;
        }
        if (!$sent) {
            $this->db->run('DELETE FROM mail_challenges WHERE browser=? AND verifier=?',[$this->browser,$hash]);
            throw new Failure(503,'mail');
        }
        return ['sent'=>true];
    }

    private function verify(array $data): array
    {
        $this->db->limit('verification'.$this->browser,10);
        $code = field($data,'code',6);
        if (!preg_match('/^[0-9]{6}$/D',$code)) throw new Failure(422,'otp');
        // Reserve an attempt before the expensive comparison and release the SQLite write lock.
        $challenge = $this->db->transaction(function () {
            $entry = $this->db->run('SELECT * FROM mail_challenges WHERE browser=? AND tries>0 AND expires>?',
                [$this->browser,time()])->fetch();
            if (!$entry) throw new Failure(403,'otp');
            $this->db->run('UPDATE mail_challenges SET tries=tries-1 WHERE browser=?',[$this->browser]);
            return $entry;
        });
        if (!password_verify($code,$challenge['verifier'])) throw new Failure(403,'otp');
        $token = bin2hex(random_bytes(32));
        $until = time()+30*86400;
        $this->db->transaction(function () use ($challenge,$token,$until) {
            $used = $this->db->run('DELETE FROM mail_challenges WHERE browser=? AND verifier=? AND expires>?',
                [$this->browser,$challenge['verifier'],time()]);
            if ($used->rowCount()!==1) throw new Failure(403,'otp');
            $this->db->run('INSERT INTO accounts(id,email,tag) VALUES (?,?,lower(hex(randomblob(6)))) ON CONFLICT(email) DO NOTHING',
                [identifier(),$challenge['email']]);
            $id = $this->db->run('SELECT id FROM accounts WHERE email=?',[$challenge['email']])->fetchColumn();
            $this->db->run('DELETE FROM account_sessions WHERE digest=?',[$this->digest]);
            $this->db->run('INSERT INTO account_sessions VALUES(?,?,?)',[hash('sha256',$token),$id,$until]);
        });
        $this->setLogin($token,$until);
        return $this->details();
    }

    private function setLogin(string $token, int $until): void
    {
        setcookie($this->cookie,$token,['path'=>'/','httponly'=>true,'secure'=>!$this->local,
            'samesite'=>'Strict','expires'=>$until ?: time()-86400]);
        $this->digest = hash('sha256',$token);
    }

    public function current(): string|false
    {
        return $this->db->run('SELECT account FROM account_sessions WHERE digest=? AND expires>?',
            [$this->digest,time()])->fetchColumn();
    }

    private function details(): array
    {
        $id = $this->current();
        if (!$id) return ['user'=>null];
        $user = $this->db->run('SELECT email,name,portrait,tag,pro_until,version,uploaded,downloaded FROM accounts WHERE id=?',[$id])->fetch();
        if (!$user) return ['user'=>null];
        $user['calls'] = $this->db->run('SELECT name,owner,capacity,started FROM recent_calls
          WHERE account=? AND started>? ORDER BY started DESC,rowid DESC LIMIT 10',[$id,time()-30*86400])->fetchAll();
        return ['user'=>$user];
    }

    public function record(array $info): void
    {
        if (empty($_COOKIE[$this->cookie])) return;
        $this->db->transaction(function () use ($info) {
            $id = $this->current();
            if (!$id) return;
            $this->db->run('INSERT INTO recent_calls VALUES(?,?,?,?,?,?)',
                [$id,$info['member'],$info['name'],(int)$info['owner'],$info['capacity'],time()]);
            $this->db->run('DELETE FROM recent_calls WHERE account=? AND member NOT IN
                (SELECT member FROM recent_calls WHERE account=? ORDER BY started DESC,rowid DESC LIMIT 10)',[$id,$id]);
        });
    }

    private function cleanup(): void
    {
        foreach (['mail_challenges','account_sessions','recent_calls'] as $table) {
            $date = $table==='recent_calls' ? 'started' : 'expires';
            $cutoff = $date==='started' ? time()-30*86400 : time();
            $this->db->run("DELETE FROM $table WHERE rowid IN (SELECT rowid FROM $table WHERE $date<=? LIMIT 100)",[$cutoff]);
        }
    }
}
