import json, re, sys
from dishes import D, ING
ids = [r['id'] for r in json.load(open(sys.argv[1]))['R']]
print('dishes', len(D), 'missing', [i for i in ids if i not in D], 'extra', [i for i in D if i not in ids])
import inspect; src = open('dishes.py').read(); bad = set()
import ast
for n in ast.walk(ast.parse(src)):
    if isinstance(n, ast.Constant) and isinstance(n.value, str) and (';' in n.value or re.match(r'^[a-z_]+(\*\d+)?( |$)', n.value)):
        for t in n.value.split(';'):
            w = t.strip().split()
            if w and (len(w) > 1 or '*' in w[0]):
                k = w[0].split('*')[0]
                if k not in ING: bad.add(k)
print('unknown', bad)
