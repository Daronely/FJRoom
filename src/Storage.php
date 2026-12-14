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
        if ((int)$this->run('PRAGMA user_version')->fetchColumn() < 5) {
            $this->transaction(function () {
                // Another worker may have finished the migration while this one waited.
                $version = (int)$this->run('PRAGMA user_version')->fetchColumn();
                for ($number = $version + 1; $number <= 5; ++$number) {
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

    public function clean(): void
    {
        $now = time();
        $this->run('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 50)', [$now]);
        $this->run('DELETE FROM rooms WHERE permanent=0 AND id IN (SELECT room_id FROM members WHERE owner=1 AND lease<=? LIMIT 50)', [$now]);
        $this->run('DELETE FROM members WHERE room_id IN (SELECT room_id FROM members WHERE owner=1 AND lease<=? LIMIT 50)', [$now]);
        $this->run('DELETE FROM members WHERE id IN (SELECT id FROM members WHERE lease<=? LIMIT 100)', [$now]);
        $this->run('DELETE FROM signals WHERE seq IN (SELECT seq FROM signals WHERE expires<=? LIMIT 200)', [$now]);
        $this->run('DELETE FROM attempts WHERE bucket IN (SELECT bucket FROM attempts WHERE expires<=? LIMIT 200)', [$now]);
    }
}
