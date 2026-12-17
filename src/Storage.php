<?php
declare(strict_types=1);

final class Storage
{
    private PDO $db;

    public function __construct(string $path)
    {
        umask(0077);
        if (!is_dir(dirname($path)) && !mkdir(dirname($path), 0700, true) && !is_dir(dirname($path))) {
            throw new RuntimeException('Storage unavailable');
        }
        $this->db = new PDO('sqlite:' . $path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $this->db->exec('PRAGMA busy_timeout=1800');
        $this->db->exec('PRAGMA foreign_keys=ON');
        if ((int)$this->run('PRAGMA user_version')->fetchColumn() < 9) {
            $this->transaction(function () {
                // Another worker may have finished the migration while this one waited.
                $version = (int)$this->run('PRAGMA user_version')->fetchColumn();
                for ($number = $version + 1; $number <= 9; ++$number) {
                    $path = dirname(__DIR__) . sprintf('/migrations/%03d.sql', $number);
                    $this->db->exec(file_get_contents($path));
                }
            });
        }
    }

    public function run(string $sql, array $args = []): PDOStatement
    {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($args);
        return $stmt;
    }

    public function transaction(callable $work, bool $readOnly = false): mixed
    {
        $this->db->exec($readOnly ? 'BEGIN' : 'BEGIN IMMEDIATE');
        try {
            $result = $work();
            $this->db->exec('COMMIT');
            return $result;
        } catch (Throwable $e) {
            $this->db->exec('ROLLBACK');
            throw $e;
        }
    }

    public function limit(string $key, int $max, int $window = 60): void
    {
        $now = time();
        $bucket = hash('sha256', $key . ':' . intdiv($now, $window));
        // Atomic on SQLite 3.24+, including hosts without the RETURNING clause.
        $changed = $this->run('INSERT INTO attempts VALUES (?,1,?)
              ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits < ?',
              [$bucket, $now + $window, $max])->rowCount();
        if ($changed === 0) {
            header('Retry-After: ' . ($window - $now % $window));
            throw new Failure(429,'slow');
        }
    }

    // Called under the same write lock as departure or expiry.
    public function promote(string $room, string $target): bool
    {
        if (!$target || !$this->run('SELECT 1 FROM members WHERE id=? AND room_id=? AND owner=0 AND client>=8 AND lease>?',
            [$target,$room,time()])->fetchColumn()) return false;
        $this->run('UPDATE members SET musicRole=0 WHERE room_id=? AND musicRole>0',[$room]);
        $this->run('UPDATE members SET owner=0 WHERE room_id=? AND owner=1',[$room]);
        $this->run('UPDATE members SET owner=1, micLocked=0, fxLocked=0, musicRole=0 WHERE room_id=? AND id=?',[$room,$target]);
        $this->run("UPDATE room_policy SET revision=revision+1,deputy='' WHERE room_id=?",[$room]);
        $this->run('UPDATE rooms SET active_at=? WHERE id=?',[time(),$room]);
        return true;
    }

    public function recoverHosts(): void
    {
        $rows=$this->run("SELECT p.room_id,p.deputy FROM room_policy p JOIN members m ON m.room_id=p.room_id
            WHERE m.owner=1 AND m.lease<=? AND p.deputy<>''",[time()])->fetchAll();
        foreach ($rows as $row) $this->promote($row['room_id'],$row['deputy']);
    }

    public function expireSaved(): void
    {
        $this->run('DELETE FROM rooms WHERE permanent=1 AND active_at<=?
            AND NOT EXISTS(SELECT 1 FROM members m WHERE m.room_id=rooms.id AND m.owner=1 AND m.lease>?)',
            [time()-86400,time()]);
    }

    public function clean(): void
    {
        $now = time();
        $this->run('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 50)', [$now]);
        $this->recoverHosts();
        $this->expireSaved();
        $this->run('DELETE FROM availability WHERE until_at<=?',[$now]);
        $this->run('DELETE FROM room_invites WHERE until_at<=?',[$now]);
        $this->run('DELETE FROM reports WHERE created<?',[$now-30*86400]);
        $this->run('DELETE FROM rooms WHERE permanent=0 AND id IN (SELECT room_id FROM members WHERE owner=1 AND lease<=? LIMIT 50)', [$now]);
        $this->run('DELETE FROM members WHERE room_id IN (SELECT room_id FROM members WHERE owner=1 AND lease<=? LIMIT 50)', [$now]);
        $this->run('DELETE FROM members WHERE id IN (SELECT id FROM members WHERE lease<=? LIMIT 100)', [$now]);
        $this->run('DELETE FROM signals WHERE seq IN (SELECT seq FROM signals WHERE expires<=? LIMIT 200)', [$now]);
        $this->run('DELETE FROM attempts WHERE bucket IN (SELECT bucket FROM attempts WHERE expires<=? LIMIT 200)', [$now]);
    }
}
