<?php
declare(strict_types=1);

final class Failure extends RuntimeException
{
    public function __construct(int $status, string $message)
    {
        parent::__construct($message, $status);
    }
}

function field(array $data, string $key, int $max, bool $optional=false): string
{
    $value = $data[$key] ?? ($optional ? '' : null);
    if (!is_string($value) || strlen($value)>$max || (!$optional && $value==='')) {
        throw new Failure(422,'invalid');
    }
    return $value;
}

function identifier(): string
{
    return bin2hex(random_bytes(16));
}

final class Rooms
{
    public function __construct(
        private Storage $db,
        private array $config,
        private string $session
    ) {}

    public function enter(array $input, bool $create): array
    {
        $name = Normalizer::normalize(trim(field($input,'name',150)));
        if ($name===false || !preg_match('/[\p{L}\p{N}]/u', $name) || mb_strlen($name)>30 || !preg_match('/^[\p{L}\p{N}\p{M} ._\x{200C}-]+$/uD', $name)) {
            throw new Failure(422,'name');
        }
        $name = preg_replace('/ +/u', ' ', $name);
        $key = mb_strtolower(str_replace(['ي','ك', '‌'], ['ی','ک',''], $name));
        $capacity = $input['capacity'] ?? 2;
        if (!is_int($capacity) || $capacity<2 || $capacity>4) throw new Failure(422,'invalid');
        $password = field($input,'password',72,true);
        if (str_contains($password,chr(0)) || ($password!=='' && mb_strlen($password)<6)) {
            throw new Failure(422,'password');
        }
        $invite = $create ? identifier() : field($input,'code',32);
        $digest = hash('sha256', $invite);
        $hash = null;
        if ($create) {
            $hash = $password === '' ? null : password_hash($password, PASSWORD_DEFAULT);
        } else {
            $room = $this->db->run('SELECT * FROM rooms WHERE invite_digest=? AND expires>?',[$digest,time()])->fetch();
            if (!$room || ($room['password_hash'] && !password_verify($password,$room['password_hash']))) {
                throw new Failure(403,'invite');
            }
        }

        return $this->db->transaction(function () use ($digest,$invite,$create,$hash,$name,$key,$capacity,$input) {
            $this->db->clean();
            $now = time();
            if ($create) {
                $id = identifier();
                $expires = $now + $this->config['room_seconds'];
                $this->db->run('INSERT INTO rooms VALUES(?,?,?,?)',[$id,$digest,$hash,$expires]);
                $this->db->run('INSERT INTO room_policy(room_id,capacity) VALUES(?,?)',[$id,$capacity]);
            } else {
                // Check the current invitation digest again under the same lock as seat allocation.
                $active = $this->db->run('SELECT r.id,r.expires FROM rooms r JOIN members m ON r.id=m.room_id
                  WHERE r.invite_digest=? AND r.expires>? AND m.owner=1 AND m.lease>?',[$digest,$now,$now])->fetch();
                if (!$active) throw new Failure(403,'invite');
                $id = $active['id'];
                $expires = $active['expires'];
                $banned = $this->db->run('SELECT 1 FROM removals WHERE room_id=? AND session_digest=?',[$id,$this->session]);
                if ($banned->fetchColumn()) throw new Failure(403,'removed');
                $rules = $this->policy($id);
                $capacity = $rules['capacity'];
                if ($rules['locked']) throw new Failure(409,'locked');
                if ($capacity>2 && ($input['protocol']??0)!==2) throw new Failure(409,'upgrade');
                $this->db->run('DELETE FROM members WHERE room_id=? AND lease<=?',[$id,$now]);
                $members = $this->db->run('SELECT * FROM members WHERE room_id=?',[$id])->fetchAll();
                foreach ($members as $member) {
                    if ($member['session_digest']===$this->session) throw new Failure(409,'duplicate');
                    if ($member['name_key']===$key) throw new Failure(409,'taken');
                }
                if (count($members)>=$capacity) throw new Failure(409,'full');
            }
            $member = identifier();
            $this->db->run('INSERT INTO members (id,room_id,session_digest,name,name_key,owner,lease) VALUES(?,?,?,?,?,?,?)',
                [$member,$id,$this->session,$name,$key,(int)$create,$now+$this->config['lease_seconds']]);
            return ['member'=>$member,'epoch'=>1,'code'=>$invite,'owner'=>$create,'name'=>$name,'expires'=>$expires,'remaining'=>$expires-$now]+$this->policy($id);
        });
    }

    private function member(string $id, int $epoch): array
    {
        $now = time();
        $me = $this->db->run('SELECT m.*,r.expires,r.invite_digest FROM members m JOIN rooms r ON r.id=m.room_id
          JOIN members host ON host.room_id=r.id AND host.owner=1
          WHERE m.id=? AND m.session_digest=? AND m.lease>? AND host.lease>? AND r.expires>?',
          [$id,$this->session,$now,$now,$now])->fetch();
        if (!$me) {
            $removed = $this->db->run('SELECT 1 FROM removals WHERE member_id=? AND session_digest=?',[$id,$this->session]);
            throw new Failure(410,$removed->fetchColumn() ? 'removed' : 'closed');
        }
        if ($me['epoch']!==$epoch) throw new Failure(409,'replaced');
        return $me;
    }

    public function handle(string $action, array $input): array
    {
        $id = field($input,'member',32);
        $epoch = $input['epoch'] ?? 0;
        if (!is_int($epoch) || $epoch<1) throw new Failure(422,'invalid');
        if ($action==='sync' && empty($input['out']) && empty($input['ack'])) {
            // Observe the roster and its pending signals in one SQLite read snapshot.
            $snapshot = $this->db->transaction(function () use ($id,$epoch) {
                $me = $this->member($id,$epoch);
                if ($me['lease']<=time()+$this->config['lease_seconds']-15) return null;
                return $this->snapshot($me);
            }, readOnly: true);
            if ($snapshot!==null) return $snapshot;
        }
        return $this->db->transaction(function () use ($action,$input,$id,$epoch) {
            $me = $this->member($id,$epoch);
            if ($action==='leave') {
                if ($me['owner']) $this->db->run('DELETE FROM rooms WHERE id=?',[$me['room_id']]);
                else $this->db->run('DELETE FROM members WHERE id=?',[$id]);
                return ['left'=>true];
            }
            if ($action==='moderate') return $this->moderate($me,$input);
            if ($action==='resume') {
                $this->db->run('DELETE FROM signals WHERE sender=? OR recipient=?',[$id,$id]);
                $this->db->run('UPDATE members SET epoch=epoch+1 WHERE id=?',[$id]);
                $me['epoch']++;
            } elseif ($action==='sync') {
                $this->deliver($me,$input);
            } else throw new Failure(422,'invalid');
            if ($action==='resume' || $me['lease']<=time()+$this->config['lease_seconds']-15) {
                $me['lease']=time()+$this->config['lease_seconds'];
                $this->db->run('UPDATE members SET lease=? WHERE id=?',[$me['lease'],$id]);
                if (random_int(0,7)===0) $this->db->clean();
            }
            return $this->snapshot($me);
        });
    }

    private function snapshot(array $me): array
    {
        $now = time();
        $peers = $this->db->run('SELECT id,name,owner,epoch FROM members WHERE room_id=? AND id!=? AND lease>?',
            [$me['room_id'],$me['id'],$now])->fetchAll();
        $signals = $this->db->run('SELECT seq,sender,payload FROM signals WHERE recipient=? AND expires>? AND payload IS NOT NULL ORDER BY seq LIMIT 32',
            [$me['id'],$now])->fetchAll();
        return ['peers'=>$peers,'signals'=>$signals,'epoch'=>$me['epoch'],'ttl'=>min($me['lease'],$me['expires'])-$now,
            'remaining'=>$me['expires']-$now,'inviteDigest'=>$me['owner'] ? $me['invite_digest'] : null]+$this->policy($me['room_id']);
    }

    private function policy(string $room): array
    {
        $found = $this->db->run('SELECT capacity,locked,revision FROM room_policy WHERE room_id=?',[$room])->fetch();
        return $found ?: ['capacity'=>2,'locked'=>0,'revision'=>1];
    }

    private function moderate(array $me, array $data): array
    {
        if (!$me['owner']) throw new Failure(403,'host');
        $room = $me['room_id'];
        $op = field($data,'operation',12);
        $policy = $this->policy($room);
        if (($data['revision']??0)!==$policy['revision']) throw new Failure(409,'changed');
        $locked = $policy['locked'];
        $reply = [];
        if ($op==='lock' || $op==='unlock') {
            $locked = (int)($op==='lock');
        } elseif ($op==='rotate' || $op==='remove') {
            if ($op==='remove') {
                $id = field($data,'target',32);
                $guest = $this->db->run('SELECT session_digest FROM members WHERE room_id=? AND id=? AND owner=0 AND lease>?',
                    [$room,$id,time()])->fetchColumn();
                if (!$guest) throw new Failure(409,'gone');
                $this->db->run('INSERT INTO removals VALUES(?,?,?)',[$room,$guest,$id]);
                $this->db->run('DELETE FROM members WHERE id=? AND room_id=?',[$id,$room]);
            }
            // Rotate on removal so a fresh browser cannot reuse the old invitation.
            $code = identifier();
            $this->db->run('UPDATE rooms SET invite_digest=? WHERE id=?',[hash('sha256',$code),$room]);
            $reply['code'] = $code;
        } else throw new Failure(422,'invalid');
        $this->db->run('INSERT INTO room_policy(room_id,capacity,locked,revision) VALUES(?,?,?,?)
            ON CONFLICT(room_id) DO UPDATE SET locked=excluded.locked, revision=excluded.revision',
            [$room,$policy['capacity'],$locked,$policy['revision']+1]);
        return $reply + $this->policy($room);
    }

    private function deliver(array $me, array $data): void
    {
        $ack = $data['ack'] ?? 0;
        if (!is_int($ack) || $ack<0) throw new Failure(422,'invalid');
        if ($ack) $this->db->run('UPDATE signals SET payload=NULL WHERE recipient=? AND seq<=? AND payload IS NOT NULL',[$me['id'],$ack]);
        $out = $data['out'] ?? [];
        if (!is_array($out) || count($out)>16) throw new Failure(422,'invalid');
        if (!$out) return;
        $to = field($data,'to',32);
        $target = $this->db->run('SELECT epoch,owner FROM members WHERE id=? AND room_id=? AND id!=? AND lease>?',
            [$to,$me['room_id'],$me['id'],time()])->fetch();
        if (!$target || $target['epoch']!==($data['toEpoch']??0)) throw new Failure(409,'stale');
        // The host offers to guests. Between guests the lower hexadecimal member ID offers.
        $offers = $me['owner'] || (!$target['owner'] && strcmp($me['id'],$to)<0);
        foreach ($out as $s) {
            if (!is_array($s)) throw new Failure(422,'invalid');
            $clientId = field($s,'id',40);
            $type = field($s,'type',12);
            $item = ['type'=>$type,'generation'=>field($s,'generation',40),'epoch'=>$me['epoch']];
            if ($type==='ice') {
                $item['candidate']=field($s,'candidate',2048);
                $item['mid']=field($s,'mid',32);
            } elseif ($type===($offers?'offer':'answer')) {
                $item['sdp']=field($s,'sdp',32768);
                if (!str_starts_with($item['sdp'],'v=0')) throw new Failure(422,'invalid');
            } elseif ($type!=='restart' || $offers) throw new Failure(422,'invalid');
            $this->db->run('INSERT INTO signals(sender,recipient,client_id,payload,expires) VALUES(?,?,?,?,?)
              ON CONFLICT(sender,client_id) DO NOTHING',[$me['id'],$to,$clientId,json_encode($item,JSON_THROW_ON_ERROR),time()+60]);
        }
        $load=$this->db->run('SELECT count(*) AS n,sum(length(payload)) AS bytes FROM signals WHERE sender=? AND expires>?',[$me['id'],time()])->fetch();
        if ($load['n']>128 || $load['bytes']>262144) throw new Failure(429,'slow');
    }
}
