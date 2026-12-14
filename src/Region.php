<?php
declare(strict_types=1);

// RIPE NCC delegated resource statistics, 2026-12-13. No external lookup of visitor addresses.
// The country of registration is an approximate language hint only.
function persianRegion(string $address): bool
{
    $packed = @inet_pton($address);
    if (!$packed) return false;
    if (strlen($packed) === 4) $packed = str_repeat("\0",10)."\xff\xff".$packed;
    $key = bin2hex($packed);
    $table = @file_get_contents(__DIR__.'/region.txt');
    if (!$table || strlen($table)%65 !== 0) return false;
    $low=0;
    $high=intdiv(strlen($table),65)-1;
    while ($low <= $high) {
        $mid = intdiv($low+$high,2);
        if (strcmp($key,substr($table,65*$mid,32))<0) $high=$mid-1;
        elseif (strcmp($key,substr($table,65*$mid+32,32))>0) $low=$mid+1;
        else return true;
    }
    return false;
}
