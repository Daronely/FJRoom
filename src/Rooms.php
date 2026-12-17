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

    // Older tabs use the v8 handshake. Only capable peers negotiate extra audio tracks.
    private static function clientVersion(bool $v8, array $input): int
    {
        if (!$v8) return 0;
        if (($input['roomAudio'] ?? false) !== true) return 8;
        return ($input['audioRoles'] ?? false) === true ? 10 : 9;
    }

    public function enter(array $input, bool $create, string|false $user=false): array
    {
        $name = Normalizer::normalize(trim(field($input,'name',150)));
        if ($name===false || !preg_match('/[\p{L}\p{N}]/u', $name) || mb_strlen($name)>30 || !preg_match('/^[\p{L}\p{N}\p{M} ._\x{200C}-]+$/uD', $name)) {
            throw new Failure(422,'name');
        }
        $name = preg_replace('/ +/u', ' ', $name);
        $key = mb_strtolower(str_replace(['ي','ك', '‌'], ['ی','ک',''], $name));
        $capacity = $create ? ($input['capacity'] ?? 2) : 2;
        $visibility = $input['visibility'] ?? 'invite';
        $hours = $input['hours'] ?? 4;
        $title = trim(field($input,'title',180,true));
        $saved = field($input,'saved',32,true);
        $listed = field($input,'listing',32,true);
        if (!in_array($visibility,['invite','friends','public'],true) || !in_array($hours,[0,1,2,3,4],true)
            || mb_strlen($title)>40 || preg_match('/[\p{Cc}\p{Cf}]/u',str_replace('‌','',$title))) throw new Failure(422,'invalid');
        if ($create && $visibility==='friends' && !$user) throw new Failure(401,'signedOut');
        if (!is_int($capacity) || $capacity<2 || $capacity>6) throw new Failure(422,'invalid');
        $password = field($input,'password',72,true);
        if (str_contains($password,chr(0)) || ($password!=='' && mb_strlen($password)<6)) {
            throw new Failure(422,'password');
        }
        $invite = $create ? identifier() : ($listed!==''?'':field($input,'code',32));
        $digest = hash('sha256', $invite);
        $hash = null;
        if ($create) {
            $hash = $password === '' ? null : password_hash($password, PASSWORD_DEFAULT);
        } else {
            $room = $listed!=='' ?
                $this->db->run("SELECT r.* FROM rooms r WHERE r.id=? AND r.expires>? AND
                    (r.visibility IN ('public','friends') OR EXISTS(SELECT 1 FROM room_invites i JOIN members m ON m.id=i.host
                    WHERE i.digest=r.invite_digest AND m.room_id=r.id AND m.owner=1 AND i.recipient=? AND i.until_at>?))",
                    [$listed,time(),$user?:'',time()])->fetch() :
                $this->db->run('SELECT * FROM rooms WHERE invite_digest=? AND expires>?',[$digest,time()])->fetch();
            if (!$room || ($room['password_hash'] && !password_verify($password,$room['password_hash']))) {
                throw new Failure(403,'invite');
            }
            $digest=$room['invite_digest'];
        }

        return $this->db->transaction(function () use ($digest,$invite,$create,$hash,$name,$key,$capacity,$input,$user,$hours,$title,$visibility,$saved,$listed) {
            $this->db->clean();
            $now = time();
            if ($create) {
                $until=$user?(int)$this->db->run('SELECT pro_until FROM accounts WHERE id=?',[$user])->fetchColumn():0;
                if (($capacity>4 || !$hours || $saved!=='') && $until<=$now) throw new Failure(403,'pro');
                if ($saved!=='') {
                    $stored=$this->db->run('SELECT id,expires FROM rooms WHERE id=? AND creator=? AND permanent=1 AND expires>?',
                        [$saved,$user,$now])->fetch();
                    if (!$stored) throw new Failure(410,'closed');
                    $id=$saved;
                    $expires=$stored['expires'];
                    if ($this->db->run('SELECT 1 FROM members WHERE room_id=? AND owner=1 AND lease>?',[$id,$now])->fetchColumn()) {
                        throw new Failure(409,'duplicate');
                    }
                    $this->db->run('DELETE FROM members WHERE room_id=?',[$id]);
                    $this->db->run('UPDATE rooms SET invite_digest=? WHERE id=?',[$digest,$id]);
                    $this->db->run('UPDATE room_policy SET locked=0,deputy=?,revision=revision+1 WHERE room_id=?',['',$id]);
                } else {
                    if (!$hours && $this->db->run('SELECT count(*) FROM rooms WHERE creator=? AND permanent=1 AND expires>?',[$user,$now])->fetchColumn()>=3) {
                        throw new Failure(409,'roomLimit');
                    }
                    $id = identifier();
                    $expires = $hours ? $now+min($hours*3600,$this->config['room_seconds']) : $until;
                    $this->db->run('INSERT INTO rooms(id,invite_digest,password_hash,expires,creator,title,visibility,permanent,created)
                        VALUES(?,?,?,?,?,?,?,?,?)',[$id,$digest,$hash,$expires,$user?:null,$title,$visibility,(int)!$hours,$now]);
                    $this->db->run('INSERT INTO room_policy(room_id,capacity,extra) VALUES(?,?,?)',[$id,min(4,$capacity),max(0,$capacity-4)]);
                }
            } else {
                // Check the current invitation digest again under the same lock as seat allocation.
                $active = $this->db->run('SELECT r.id,r.expires,r.creator,r.visibility FROM rooms r JOIN members m ON r.id=m.room_id
                  WHERE r.invite_digest=? AND r.expires>? AND m.owner=1 AND m.lease>?',[$digest,$now,$now])->fetch();
                if (!$active) throw new Failure(403,'invite');
                if ($active['visibility']==='friends' && (!$user || !$active['creator'] ||
                    !$this->db->run('SELECT 1 FROM friendships WHERE accepted=1 AND
                    ((sender=? AND recipient=?) OR (recipient=? AND sender=?))',
                    [$user,$active['creator'],$user,$active['creator']])->fetchColumn())) throw new Failure(403,'friendsOnly');
                $id = $active['id'];
                if ($listed!=='' && $active['visibility']==='invite') {
                    $valid=$this->db->run('SELECT i.host FROM room_invites i JOIN members m ON m.id=i.host
                        WHERE i.recipient=? AND i.digest=? AND i.until_at>? AND m.owner=1 AND m.room_id=?
                        AND EXISTS (SELECT 1 FROM friendships f WHERE f.accepted=1 AND
                         ((f.sender=m.account AND f.recipient=i.recipient) OR (f.recipient=m.account AND f.sender=i.recipient)))',
                        [$user?:'',$digest,$now,$id])->fetchColumn();
                    if (!$valid) throw new Failure(403,'invite');
                    $this->db->run('DELETE FROM room_invites WHERE host=? AND recipient=?',[$valid,$user]);
                }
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
            if ($create) $this->db->run('UPDATE rooms SET active_at=? WHERE id=?',[$now,$id]);
            $member = identifier();
            $client = self::clientVersion(($input['client'] ?? 0) === 8, $input);
            $this->db->run('INSERT INTO members (id,room_id,session_digest,name,name_key,owner,lease,account,originator,client) VALUES(?,?,?,?,?,?,?,?,?,?)',
                [$member,$id,$this->session,$name,$key,(int)$create,$now+$this->config['lease_seconds'],$user?:null,(int)$create,$client]);
            return ['lead'=>$create,'member'=>$member,'selfProfile'=>$this->profileKey($member),'epoch'=>1,'code'=>$invite,'owner'=>$create,'name'=>$name,'expires'=>$expires,'remaining'=>$expires-$now]+$this->policy($id);
        });
    }

    private function member(string $id, int $epoch): array
    {
        $now = time();
        $me = $this->db->run('SELECT m.*,r.expires,r.invite_digest,r.permanent,host.lease AS host_lease FROM members m JOIN rooms r ON r.id=m.room_id
          JOIN members host ON host.room_id=r.id AND host.owner=1
          WHERE m.id=? AND m.session_digest=? AND m.lease>? AND r.expires>?',
          [$id,$this->session,$now,$now])->fetch();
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
        if ($action==='report') {
            $me=$this->member($id,$epoch);
            if ($me['host_lease']<=time()) throw new Failure(410,'closed');
            $target=$this->db->run('SELECT id,name,account,session_digest FROM members WHERE room_id=? AND id=? AND id!=? AND lease>?',
                [$me['room_id'],field($input,'target',32),$id,time()])->fetch();
            $reason=field($input,'reason',24);
            if (!$target || !in_array($reason,['spam','abuse','other'],true)) throw new Failure(422,'invalid');
            $this->db->limit('reports'.$this->session,10,3600);
            $this->db->run('INSERT OR IGNORE INTO reports(reporter,subject,label,reason,created) VALUES(?,?,?,?,?)',
                [hash('sha256',$this->session),$target['account'] ?: hash('sha256',$target['session_digest']),$target['name'],$reason,time()]);
            return ['ok'=>true];
        }
        if ($action==='person') {
            $me=$this->member($id,$epoch);
            if ($me['host_lease']<=time()) throw new Failure(410,'closed');
            $profile=$this->db->run("SELECT a.tag,a.name,a.portrait,a.pro_until>? AS pro,
                CASE WHEN a.pro_until>? THEN a.cover ELSE '' END AS cover
                FROM members m JOIN accounts a ON a.id=m.account WHERE m.room_id=? AND m.id=? AND m.lease>?",
                [time(),time(),$me['room_id'],field($input,'target',32),time()])->fetch();
            return ['profile'=>$profile?:null];
        }
        if ($action==='sync' && empty($input['out']) && empty($input['ack'])) {
            // Observe the roster and its pending signals in one SQLite read snapshot.
            $snapshot = $this->db->transaction(function () use ($id,$epoch) {
                $me = $this->member($id,$epoch);
                if ($me['host_lease']<=time() || $me['lease']<=time()+$this->config['lease_seconds']-24) return null;
                return $this->snapshot($me);
            }, readOnly: true);
            if ($snapshot!==null) return $snapshot;
        }
        return $this->db->transaction(function () use ($action,$input,$id,$epoch) {
            $me = $this->member($id,$epoch);
            if ($me['host_lease']<=time()) {
                $this->db->recoverHosts();
                $me=$this->member($id,$epoch);
                if ($me['host_lease']<=time()) throw new Failure(410,'closed');
            }
            if ($action==='leave') {
                if ($me['owner']) {
                    $room=$me['room_id'];
                    $this->db->run('UPDATE rooms SET active_at=? WHERE id=?',[time(),$room]);
                    $deputy=$this->policy($room)['deputy']??'';
                    if (empty($input['endAll']) && $this->db->promote($room,$deputy)) {
                        $this->db->run('DELETE FROM members WHERE id=?',[$id]);
                        return ['left'=>true,'transferred'=>true];
                    }
                } else {
                    $this->db->run("UPDATE room_policy SET deputy='',revision=revision+1 WHERE room_id=? AND deputy=?",[$me['room_id'],$id]);
                }
                if ($me['owner'] && $me['permanent']) $this->db->run('DELETE FROM members WHERE room_id=?',[$me['room_id']]);
                elseif ($me['owner']) $this->db->run('DELETE FROM rooms WHERE id=?',[$me['room_id']]);
                else $this->db->run('DELETE FROM members WHERE id=?',[$id]);
                return ['left'=>true];
            }
            if ($action==='moderate') return $this->moderate($me,$input);
            if ($action==='resume') {
                $this->db->run('DELETE FROM signals WHERE sender=? OR recipient=?',[$id,$id]);
                // A refresh can load a different bundle. Update support as the peers rebuild their links.
                $client = self::clientVersion($me['client'] >= 8, $input);
                $this->db->run('UPDATE members SET epoch=epoch+1,client=? WHERE id=?',[$client,$id]);
                $me['epoch']++;
            } elseif ($action==='sync') {
                $this->deliver($me,$input);
            } else throw new Failure(422,'invalid');
            if ($action==='resume' || $me['lease']<=time()+$this->config['lease_seconds']-24) {
                $me['lease']=time()+$this->config['lease_seconds'];
                $this->db->run('UPDATE members SET lease=? WHERE id=?',[$me['lease'],$id]);
                if ($me['owner'] && $me['permanent']) $this->db->run('UPDATE rooms SET active_at=? WHERE id=?',[time(),$me['room_id']]);
                if (random_int(0,7)===0) $this->db->clean();
            }
            return $this->snapshot($me);
        });
    }

    private function profileKey(string $member): ?string
    {
        return $this->db->run("SELECT a.version||'-'||(a.pro_until>?) FROM accounts a JOIN members m
            ON a.id=m.account WHERE m.id=?",[time(),$member])->fetchColumn() ?: null;
    }

    private function snapshot(array $me): array
    {
        $now = time();
        $peers = $this->db->run( "SELECT m.id,m.name,m.owner,m.epoch,m.originator AS lead,m.client,m.micLocked,m.fxLocked,m.musicRole,a.version||'-'||(a.pro_until>?) AS profile
             FROM members m LEFT JOIN accounts a ON a.id=m.account WHERE room_id=? AND m.id!=? AND lease>?",
            [$now,$me['room_id'],$me['id'],$now])->fetchAll();
        $signals = $this->db->run('SELECT seq,sender,payload FROM signals WHERE recipient=? AND expires>? AND payload IS NOT NULL ORDER BY seq LIMIT 32',
            [$me['id'],$now])->fetchAll();
        return ['micLocked'=>$me['micLocked'],'fxLocked'=>$me['fxLocked'],'musicRole'=>$me['musicRole'],
            'owner'=>(bool)$me['owner'],'lead'=>(bool)$me['originator'],'serverTime'=>$now,'peers'=>$peers,'selfProfile'=>$me['account']?$this->profileKey($me['id']):null,'signals'=>$signals,'epoch'=>$me['epoch'],'ttl'=>min($me['lease'],$me['expires'])-$now,
            'remaining'=>$me['expires']-$now,'inviteDigest'=>$me['owner'] ? $me['invite_digest'] : null]+$this->policy($me['room_id']);
    }

    private function policy(string $room): array
    {
        $found = $this->db->run('SELECT p.capacity+p.extra AS capacity,p.locked,p.revision,p.deputy,
            (SELECT id FROM members WHERE room_id=p.room_id AND musicRole=2 AND client>=10 AND lease>?) AS dj,r.title,r.visibility,r.permanent,r.password_hash IS NOT NULL AS protected
            FROM room_policy p JOIN rooms r ON r.id=p.room_id WHERE room_id=?',[time(),$room])->fetch();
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
        if ($op==='audio') {
            $target=field($data,'target',32);
            $role=$data['musicRole']??null;
            if (!is_int($role) || $role<0 || $role>2 || !is_bool($data['micLocked']??null) || !is_bool($data['fxLocked']??null))
                throw new Failure(422,'invalid');
            if (!$this->db->run('SELECT 1 FROM members WHERE id=? AND room_id=? AND owner=0 AND client>=10 AND lease>?',
                [$target,$room,time()])->fetchColumn()) throw new Failure(409,'gone');
            if ($role===2) {
                $this->db->run('UPDATE members SET musicRole=0 WHERE room_id=? AND musicRole=2',[$room]);
            }
            $this->db->run('UPDATE members SET micLocked=?,fxLocked=?,musicRole=? WHERE id=? AND room_id=?',
                [(int)$data['micLocked'], (int)$data['fxLocked'], $role, $target, $room]);
        } elseif ($op==='trust' || $op==='handoff') {
            $target=field($data,'target',32,true);
            if ($op==='handoff') {
                if (!$this->db->promote($room,$target)) throw new Failure(409,'gone');
                return ['owner'=>false]+$this->policy($room);
            }
            if ($target!=='' && !$this->db->run('SELECT 1 FROM members WHERE id=? AND room_id=? AND owner=0 AND client>=8 AND lease>?',
                [$target,$room,time()])->fetchColumn()) throw new Failure(409,'gone');
            $this->db->run('UPDATE room_policy SET deputy=? WHERE room_id=?',[$target,$room]);
        } elseif ($op==='configure') {
            $now=time();
            $actor=$data['_account']??null;
            if (!$actor || $me['account']!==$actor) throw new Failure(403,'pro');
            $until=$this->db->run('SELECT a.pro_until FROM rooms r JOIN accounts a ON r.creator=a.id
                WHERE r.id=? AND a.id=? AND a.pro_until>?',[$room,$actor,$now])->fetchColumn();
            if (!$until) throw new Failure(403,'pro');
            $cap=$data['capacity']??null;
            $hours=$data['hours']??null;
            $access=field($data,'visibility',10);
            $title=trim(field($data,'title',180,true));
            if (!is_int($cap) || $cap<2 || $cap>6 || !in_array($hours,[-1,0,1,2,3,4],true)
                || !in_array($access,['invite','friends','public'],true) || !is_bool($data['locked']??null)
                || mb_strlen($title)>40 || preg_match('/[\p{Cc}\p{Cf}]/u',str_replace('‌','',$title))) throw new Failure(422,'invalid');
            $count=$this->db->run('SELECT count(*) FROM members WHERE room_id=? AND lease>?',[$room,$now])->fetchColumn();
            if ($count>$cap) throw new Failure(409,'occupied');
            $permanent=$hours===-1?$me['permanent']:(int)($hours===0);
            if ($permanent && !$me['permanent'] && $this->db->run('SELECT count(*) FROM rooms WHERE creator=? AND permanent=1 AND expires>?',[$actor,$now])->fetchColumn()>=3)
                throw new Failure(409,'roomLimit');
            $expires=$hours===-1?$me['expires']:($permanent?$until:$now+min($hours*3600,$this->config['room_seconds']));
            $mode=field($data,'passwordMode',8);
            if (!in_array($mode,['keep','clear','set'],true)) throw new Failure(422,'invalid');
            if ($mode==='set') {
                $pass=field($data,'password',72);
                if (str_contains($pass,chr(0)) || mb_strlen($pass)<6) throw new Failure(422,'password');
                $this->db->run('UPDATE rooms SET password_hash=? WHERE id=?',[password_hash($pass,PASSWORD_DEFAULT),$room]);
            } elseif ($mode==='clear') {
                $this->db->run('UPDATE rooms SET password_hash=NULL WHERE id=?',[$room]);
            }
            if ($mode!=='keep' || $access!==$policy['visibility']) {
                $reply['code']=identifier();
                $this->db->run('UPDATE rooms SET invite_digest=? WHERE id=?',[hash('sha256',$reply['code']),$room]);
            }
            $reply['expires']=$expires;
            $reply['remaining']=$expires-$now;
            $locked=(int)$data['locked'];
            $this->db->run('UPDATE rooms SET title=?,visibility=?,permanent=?,expires=?,active_at=? WHERE id=?',
                [$title,$access,$permanent,$expires,$now,$room]);
            $this->db->run('UPDATE room_policy SET capacity=?,extra=? WHERE room_id=?',[min(4,$cap),max(0,$cap-4),$room]);
        } elseif ($op==='rename') {
            $title=trim(field($data,'title',180));
            if (!$title || mb_strlen($title)>40 || preg_match('/[\p{Cc}\p{Cf}]/u',str_replace('‌','',$title))) throw new Failure(422,'invalid');
            $this->db->run('UPDATE rooms SET title=? WHERE id=?',[$title,$room]);
        } elseif ($op==='lock' || $op==='unlock') {
            $locked = (int)($op==='lock');
        } elseif ($op==='rotate' || $op==='remove') {
            if ($op==='remove') {
                $id = field($data,'target',32);
                $guest = $this->db->run('SELECT session_digest FROM members WHERE room_id=? AND id=? AND owner=0 AND lease>?',
                    [$room,$id,time()])->fetchColumn();
                if (!$guest) throw new Failure(409,'gone');
                $this->db->run("UPDATE room_policy SET deputy='' WHERE room_id=? AND deputy=?",[$room,$id]);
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
            [$room,min(4,$policy['capacity']),$locked,$policy['revision']+1]);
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
        $target = $this->db->run('SELECT epoch,originator FROM members WHERE id=? AND room_id=? AND id!=? AND lease>?',
            [$to,$me['room_id'],$me['id'],time()])->fetch();
        if (!$target || $target['epoch']!==($data['toEpoch']??0)) throw new Failure(409,'stale');
        // Keep SDP direction stable across a change of host.
        $offers = $me['originator'] || (!$target['originator'] && strcmp($me['id'],$to)<0);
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
