import json,sys,re,glob
for f in sorted(glob.glob('o_sp_*_?.json')):
    d=json.load(open(f)); L=d['lines']
    def at(p,after=0):
        return next((l['t'] for l in L if l['t']>=after and re.search(p,l['line'])),None)
    end=at('after 7 game days'); start=at(r'main\(--game'); s=at('reached screen:0x823950'); load=at('the save is a game of'); took=at('skipped the box CD'); cl=at('script [0-9]+ click 1128 762'); h=took
    t=open(f.replace('.json','.txt')).read(); sb=re.search(r'([\d.]+) PROBE a save begins',t); sv=re.search(r'after the save.*?saving (\d+) ms',t)
    last=json.loads(t.strip().splitlines()[-1])
    print(f[5:-5],dict(engine=start,screen=s,click=cl,loaded=took,holiday=h,savebegin=sb and sb[1],saved=end,savems=sv and sv[1],week=end and h and (end-h)/1000,peak=last.get('tab at most MB'),peakat=last.get('at s'),js=last.get('JavaScript heap at most MB'),end=last.get('at the end MB'),died=d.get('died')))
