"""Build a sorted local hint table from RIPE NCC's delegated-ripencc-latest statistics."""
import ipaddress
from pathlib import Path
import sys

source = Path(sys.argv[1]).read_text().splitlines()
ranges = []
for row in source:
    parts = row.split('|')
    if parts[:2] != ['ripencc', 'IR'] or parts[2] not in ('ipv4','ipv6') or parts[6] not in ('assigned','allocated'):
        continue
    ip, number = ipaddress.ip_address(parts[3]), int(parts[4])
    if ip.version == 4:
        ip = ipaddress.IPv6Address('::ffff:' + str(ip))
        last = int(ip) + number - 1
    else:
        last = int(ip) + (1 << (128 - number)) - 1
    ranges.append((int(ip),last))
merged = []
for start,end in sorted(ranges):
    if merged and start <= merged[-1][1]+1:
        merged[-1] = (merged[-1][0],max(end,merged[-1][1]))
    else:
        merged.append((start,end))
assert len(merged)>500
path = Path(__file__).resolve().parents[1] / 'src/region.txt'
path.write_bytes(''.join(f'{lo:032x}{hi:032x}\n' for lo,hi in merged).encode('ascii'))
print(len(merged), 'ranges from', source[0].split('|')[5])
