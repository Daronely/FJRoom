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
        $message = "FJRoom\r\n\r\n".$code."\r\n\r\n".($english
            ? "Enter this code in the browser where you requested it. It expires in 10 minutes. Never share it. If you did not request a code, ignore this email."
            : "این کد را در همان مرورگری وارد کن که با آن درخواست ورود دادی. کد تا ۱۰ دقیقه معتبر است. آن را به کسی نده. اگر درخواست ورود ندادی، این ایمیل را نادیده بگیر.");
        $sent = false;
        try {
            if (function_exists('mail') && filter_var($sender,FILTER_VALIDATE_EMAIL)) {
                $sent = mail($email,'FJRoom sign-in code',chunk_split(base64_encode($message)),[
                    'From'=>'FJRoom <'.$sender.'>',
                    'MIME-Version'=>'1.0',
                    'Content-Type'=>'text/plain; charset=UTF-8',
                    'Content-Transfer-Encoding'=>'base64',
                ]);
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
