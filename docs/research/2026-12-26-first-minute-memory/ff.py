import json,re,sys
for l in json.load(open(sys.argv[1]))['lines']:
    if re.search(r'page: engine|files in |stay in the|reached screen:|save is a game|skipped the box|after \d+ game days|INPAGE|no longer read|unread|vault|RangeError|error|failed|rejected|click 1128',l['line'],re.I) and 'unlocked' not in l['line']: print('  ',l['t'],l['line'][:210])
