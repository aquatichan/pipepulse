#!/usr/bin/env python3
"""Build src/lib/data.js from BattLeDIM (Zenodo 10.5281/zenodo.4017659, CC BY 4.0).

Usage: python3 scripts/build_data.py [raw_dir]   (default: data/raw, downloads what is missing)

Night feature: 02:00-05:00 net inflow of the monitored zone, p227 + p235 - PUMP_1, m3/h.
PUMP_1 carries water on to a separate zone, so it is not demand or leakage here.
Leak labels and leak flows are the benchmark's answer key: scoring and display only.
Raw files are not redistributed in this repo."""
import collections, csv, json, os, re, statistics, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'raw')
FILES = ['2018_SCADA_Flows.csv', '2019_SCADA_Flows.csv', '2018_Leakages.csv',
         '2019_Leakages.csv', 'dataset_configuration.yaml', 'L-TOWN.inp']
os.makedirs(RAW, exist_ok=True)
for f in FILES:
    p = os.path.join(RAW, f)
    if not os.path.exists(p):
        url = f'https://zenodo.org/api/records/4017659/files/{f}/content'
        print('downloading', url)
        urllib.request.urlretrieve(url, p)


def num(s):
    return float(s.replace(',', '.')) if s else 0.0


def night_rows(name):
    """{date: [row, ...]} for the 36 five-minute readings from 02:00 up to 05:00."""
    out = collections.defaultdict(list)
    with open(os.path.join(RAW, name)) as fh:
        for r in csv.DictReader(fh, delimiter=';'):
            if 2 <= int(r['Timestamp'][11:13]) < 5:
                out[r['Timestamp'][:10]].append(r)
    return out


# ---- network geometry --------------------------------------------------------
sections = collections.defaultdict(list)
section = None
with open(os.path.join(RAW, 'L-TOWN.inp'), errors='replace') as fh:
    for line in fh:
        line = line.split(';')[0].strip()
        if not line:
            continue
        if line.startswith('['):
            section = line.strip('[]')
        else:
            sections[section].append(line.split())

links = {r[0]: (r[1], r[2]) for key in ('PIPES', 'VALVES') for r in sections[key]}
pump = next((r[1], r[2]) for r in sections['PUMPS'] if r[0] == 'PUMP_1')
adj = collections.defaultdict(set)
for a, b in links.values():
    adj[a].add(b)
    adj[b].add(a)


def reachable(start):
    seen, todo = {start}, [start]
    while todo:
        u = todo.pop()
        for v in adj[u] - seen:
            seen.add(v)
            todo.append(v)
    return seen


beyond_pump = reachable(pump[1])
assert not beyond_pump & reachable(pump[0]), 'pump must be the only way into the far zone'

coords = {r[0]: (float(r[1]), float(r[2])) for r in sections['COORDINATES']}
used = sorted({n for ab in links.values() for n in ab} | set(pump))
xs, ys = [coords[n][0] for n in used], [coords[n][1] for n in used]
span = max(max(xs) - min(xs), max(ys) - min(ys))
index = {n: i for i, n in enumerate(used)}
nodes = [[round((coords[n][0] - min(xs)) / span * 1000, 1),
          round((max(ys) - coords[n][1]) / span * 1000, 1)] for n in used]
ids = list(links)
pipes = [[index[a], index[b], 1 if a in beyond_pump else 0] for a, b in links.values()]

# ---- labels ------------------------------------------------------------------
events = {'2018': [], '2019': []}
with open(os.path.join(RAW, 'dataset_configuration.yaml')) as fh:
    for line in fh:
        m = re.match(r'- (p\d+),\s*(\d{4}-\d{2}-\d{2})[^,]*,\s*(\d{4}-\d{2}-\d{2})[^,]*,[^,]*,\s*(\w+)', line)
        if m:
            events[m[2][:4]].append({'id': m[1], 'start': m[2], 'end': m[3], 'type': m[4],
                                     'zone': 'C' if links[m[1]][0] in beyond_pump else 'AB'})

wanted = {e['id'] for ev in events.values() for e in ev} | {'p227', 'p235'}
network = {'nodes': nodes, 'pipes': pipes,
           'pipeIndex': {pid: i for i, pid in enumerate(ids) if pid in wanted},
           'sources': [index[r[0]] for r in sections['RESERVOIRS']],
           'pump': [index[pump[0]], index[pump[1]]]}

# ---- nightly series ----------------------------------------------------------
years = {}
for yr in ('2018', '2019'):
    flows, leaks = night_rows(f'{yr}_SCADA_Flows.csv'), night_rows(f'{yr}_Leakages.csv')
    rows = []
    for d in sorted(flows):
        mean = {k: round(statistics.mean(num(r[k]) for r in flows[d]), 2) for k in ('p227', 'p235', 'PUMP_1')}
        leak = statistics.mean(sum(num(v) for k, v in r.items()
                                   if k != 'Timestamp' and links[k][0] not in beyond_pump) for r in leaks[d])
        rows.append({'date': d, 'p227': mean['p227'], 'p235': mean['p235'], 'pump': mean['PUMP_1'],
                     'net': round(mean['p227'] + mean['p235'] - mean['PUMP_1'], 2),
                     'leak': round(leak, 2),
                     'clock': [round(num(r['p227']) + num(r['p235']) - num(r['PUMP_1']), 1) for r in flows[d]]})
    years[yr] = rows

payload = {'source': 'BattLeDIM L-Town, Zenodo 10.5281/zenodo.4017659 (CC BY 4.0), simulated network',
           'feature': 'night net inflow 02:00-05:00, m3/h: p227 + p235 - PUMP_1',
           'years': years, 'events': events, 'network': network}
with open(os.path.join(ROOT, 'src', 'lib', 'data.js'), 'w') as fh:
    fh.write('/* Generated by scripts/build_data.py. Do not edit by hand. */\n')
    fh.write('window.PIPEPULSE_DATA = ' + json.dumps(payload, separators=(',', ':')) + ';\n')
with open(os.path.join(ROOT, 'data', 'nightly.csv'), 'w', newline='') as fh:
    w = csv.writer(fh)
    w.writerow(['date', 'p227_m3h', 'p235_m3h', 'pump_m3h', 'net_m3h', 'true_leak_m3h'])
    for yr in ('2018', '2019'):
        for r in years[yr]:
            w.writerow([r['date'], r['p227'], r['p235'], r['pump'], r['net'], r['leak']])
print({y: len(v) for y, v in years.items()}, {y: len(v) for y, v in events.items()},
      {'nodes': len(nodes), 'pipes': len(pipes)})
