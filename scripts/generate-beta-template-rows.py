#!/usr/bin/env python3
"""supabase/seed.sql の VRChat テンプレート行を、新 UI のモック用 JSON に書き出す。
実行（リポジトリ直下）: python3 scripts/generate-beta-template-rows.py
"""
import json, sys
sql = open('supabase/seed.sql', encoding='utf-8').read()
start = sql.index('INSERT INTO "public"."templates"')
head = sql[start:sql.index('VALUES', start)]
cols = [c.strip().strip('"') for c in head[head.index('(')+1:head.rindex(')')].split(',')]
def parse_row(line):
    s = line.strip()[1:]
    out, i = [], 0
    while i < len(s):
        while s[i] in ' ,': i += 1
        if s[i] == ')': break
        if s[i] == "'":
            i += 1; buf = []
            while True:
                if s[i] == "'" and s[i+1] == "'": buf.append("'"); i += 2
                elif s[i] == "'": i += 1; break
                else: buf.append(s[i]); i += 1
            v = ''.join(buf)
            try: v = json.loads(v)
            except Exception: pass
            while i < len(s) and s[i] not in ',)': i += 1  # ::jsonb
        else:
            j = i
            while s[i] not in ',)': i += 1
            t = s[j:i].strip()
            v = None if t.upper() == 'NULL' else (True if t == 'true' else False if t == 'false' else float(t) if '.' in t else int(t))
        out.append(v)
    return dict(zip(cols, out))
rows = {}
for line in sql[start:].split('\n'):
    if line.lstrip().startswith("('vrchat-"):
        r = parse_row(line); rows[r['id']] = r
for row in rows.values():
    for unused in ('sort_order', 'sample_card_data', 'created_at', 'updated_at'):
        row.pop(unused, None)
    row['community_slugs'] = ['vrchat']
with open('src/beta/card/templateRows.json', 'w', encoding='utf-8') as f:
    json.dump(rows, f, ensure_ascii=False, indent=1)
    f.write('\n')
