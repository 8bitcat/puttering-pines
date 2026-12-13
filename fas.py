import json,sys
p='D:/GamesProjects/studio/fabrik/koncept/k-202612132002-5.json'
d=json.load(open(p,encoding='utf-8'))
d['fas']=sys.argv[1]; d['fasText']=sys.argv[2]
json.dump(d,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=2)
print('fas',d['fas'],'-',d['fasText'])
