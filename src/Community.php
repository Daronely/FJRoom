<?php
declare(strict_types=1);

final class Community
{
    public function __construct(private Storage $db, private string|false $id) {}

    public function handle(string $op, array $data): array
    {
        if ($op==='directory') return $this->directory($data);
        if (!$this->id) throw new Failure(401,'signedOut');
        if ($op==='friends') return $this->contacts();
        if ($op==='friend') return $this->change($data);
        if ($op==='cover') {
            $image = field($data,'cover',55000,true);
            if ($image!=='') {
                $raw=base64_decode($image,true);
                $size=$raw!==false ? @getimagesizefromstring($raw) : false;
                if (!$size || $size[0]!==480 || $size[1]!==270 || $size[2]!==IMAGETYPE_JPEG) {
                    throw new Failure(422,'portrait');
                }
            }
            $saved=$this->db->run('UPDATE accounts SET cover=?,version=version+1 WHERE id=? AND pro_until>?',
                [$image,$this->id,time()]);
            if (!$saved->rowCount()) throw new Failure(403,'pro');
            return ['saved'=>true];
        }
        if ($op==='saved') {
            return ['rooms'=>$this->db->run('SELECT r.id,r.title,r.visibility,
               EXISTS(SELECT 1 FROM members m WHERE m.room_id=r.id AND m.owner=1 AND m.lease>?) AS active
               FROM rooms r WHERE creator=? AND permanent=1 AND expires>? ORDER BY created DESC',
               [time(),$this->id,time()])->fetchAll()];
        }
        if ($op==='forget') {
            $removed=$this->db->run('DELETE FROM rooms WHERE id=? AND permanent=1 AND creator=?',
                [field($data,'id',32),$this->id]);
            return ['removed'=>$removed->rowCount()===1];
        }
        throw new Failure(422,'invalid');
    }

    private function directory(array $data): array
    {
        $q=mb_strtolower(trim(field($data,'query',160,true)));
        $page=$data['page']??0;
        if (!is_int($page) || $page<0 || $page>10000) throw new Failure(422,'invalid');
        $now=time();
        $query="SELECT r.id,r.title,r.visibility,r.password_hash IS NOT NULL AS protected,
            host.name AS host,p.capacity+p.extra AS capacity,p.locked,
            (SELECT count(*) FROM members m WHERE m.room_id=r.id AND m.lease>?) AS people,
            EXISTS(SELECT 1 FROM friendships f WHERE f.accepted=1 AND
              ((f.sender=? AND f.recipient=r.creator) OR (f.sender=r.creator AND f.recipient=?))) AS friend,
            r.creator=? AS mine
            FROM rooms r JOIN members host ON r.id=host.room_id AND host.owner=1
            JOIN room_policy p ON p.room_id=r.id
            WHERE r.visibility IN ('public','friends') AND r.expires>? AND host.lease>?
              AND (r.visibility='public' OR friend OR mine)
              AND (instr(lower(r.title),?)>0 OR instr(lower(host.name),?)>0)
              AND NOT EXISTS (SELECT 1 FROM removals x WHERE x.room_id=r.id AND x.session_digest=?)
            ORDER BY friend DESC,r.created DESC,r.id LIMIT 21 OFFSET ".($page*20);
        $rows=$this->db->run($query,[$now,$this->id,$this->id,$this->id,$now,$now,$q,$q,$data['_browser']])->fetchAll();
        return ['rooms'=>array_slice($rows,0,20),'more'=>count($rows)>20];
    }

    private function contacts(): array
    {
        $rows=$this->db->run('SELECT a.name,a.tag,f.accepted,f.recipient=? AS incoming,a.pro_until>? AS pro
            FROM friendships f JOIN accounts a ON a.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END
            WHERE f.sender=? OR f.recipient=? ORDER BY f.accepted,f.rowid DESC',
            [$this->id,time(),$this->id,$this->id,$this->id])->fetchAll();
        return ['friends'=>$rows];
    }

    private function change(array $data): array
    {
        $tag=strtolower(trim(field($data,'tag',12)));
        $mode=field($data,'mode',12);
        return $this->db->transaction(function () use ($tag,$mode) {
            $target=$this->db->run('SELECT id FROM accounts WHERE tag=?',[$tag])->fetchColumn();
            if (!$target || $target===$this->id) throw new Failure(404,'notFound');
            $args=[$this->id,$target,$target,$this->id];
            $both='(sender=? AND recipient=?) OR (sender=? AND recipient=?)';
            if ($mode==='request') {
                if ($this->db->run("SELECT 1 FROM friendships WHERE $both",$args)->fetchColumn()) {
                    throw new Failure(409,'requested');
                }
                foreach ([$target,$this->id] as $id) {
                    if ($this->db->run('SELECT count(*) FROM friendships WHERE sender=? OR recipient=?',[$id,$id])->fetchColumn()>=250) {
                        throw new Failure(429,'slow');
                    }
                }
                $this->db->run('INSERT INTO friendships(sender,recipient) VALUES(?,?)',[$this->id,$target]);
            } elseif ($mode==='accept') {
                $this->db->run('UPDATE friendships SET accepted=1 WHERE recipient=? AND sender=?',[$this->id,$target]);
            } elseif ($mode==='remove') {
                $this->db->run("DELETE FROM friendships WHERE $both",$args);
            } else throw new Failure(422,'invalid');
            return $this->contacts();
        });
    }
}
