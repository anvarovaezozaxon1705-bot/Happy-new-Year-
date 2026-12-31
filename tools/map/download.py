# Скачивает один слой Overture Maps для прямоугольника вокруг Ташкента.
# python3 download.py buildings building height,num_floors,class,names
# python3 download.py transportation segment class,subtype,names,access_restrictions,road_flags
# python3 download.py base water|land_use|infrastructure class,subtype,names
# python3 download.py divisions division_area names,subtype,class
import sys,os,time,re,concurrent.futures as cf,urllib.request,urllib.parse
import pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc
theme,typ,cols=sys.argv[1],sys.argv[2],sys.argv[3].split(',')
H='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
B=(69.11,41.15,69.535,41.43)
def http(url,h={}):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url,headers=h),timeout=40).read()
        except Exception as e:
            err=e;time.sleep(1+k)
    raise err
class F:
    def __init__(s,key,size): s.u=H+urllib.parse.quote(key);s.n=size;s.p=0;s.closed=False;s.tail=None
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def tell(s): return s.p
    def size(s): return s.n
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        if n==0:return b''
        T=1<<19
        if s.p>=s.n-T:
            if s.tail is None:s.t0=max(0,s.n-T);s.tail=http(s.u,{'Range':f'bytes={s.t0}-{s.n-1}'})
            d=s.tail[s.p-s.t0:s.p-s.t0+n]
        else: d=http(s.u,{'Range':f'bytes={s.p}-{s.p+n-1}'})
        s.p+=len(d);return d
    def readable(s):return True
    def seekable(s):return True
    def writable(s):return False
    def close(s):s.closed=True
    def flush(s):pass
keys=[];tok=''
while True:
    x=http(H+f'?list-type=2&prefix=release/2026-12-16.0/theme={theme}/type={typ}/'+(('&continuation-token='+urllib.parse.quote(tok,safe='')) if tok else '')).decode()
    keys+=[(k,int(n)) for k,n in re.findall(r'<Key>([^<]+\.parquet)</Key>.*?<Size>(\d+)</Size>',x)]
    m=re.search(r'<NextContinuationToken>([^<]+)',x)
    if not m:break
    tok=m[1]
print(typ,len(keys),'files',flush=True)
def one(kn):
    f=pq.ParquetFile(F(*kn),pre_buffer=False);md=f.metadata
    ix={md.schema.column(i).path:i for i in range(md.num_columns)};g=[]
    for r in range(md.num_row_groups):
        s={k:md.row_group(r).column(ix['bbox.'+k]).statistics for k in('xmin','xmax','ymin','ymax')}
        if any(v is None for v in s.values()) or (s['xmin'].min<=B[2] and s['xmax'].max>=B[0] and s['ymin'].min<=B[3] and s['ymax'].max>=B[1]):g.append(r)
    return [(kn,r,[c for c in cols+['bbox','geometry'] if c in set(f.schema_arrow.names)]) for r in g]
def rg(a):
    kn,r,cc=a;f=pq.ParquetFile(F(*kn),pre_buffer=False);t=f.read_row_group(r,columns=cc,use_threads=False);b=t['bbox'].combine_chunks()
    m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),B[2]),pc.greater_equal(b.field('xmax'),B[0])),pc.and_(pc.less_equal(b.field('ymin'),B[3]),pc.greater_equal(b.field('ymax'),B[1])))
    return t.filter(m)
with cf.ThreadPoolExecutor(32) as ex:
    J=[j for o in ex.map(one,keys) for j in o];print('groups',len(J),flush=True)
    ts=[t for t in ex.map(rg,J) if t.num_rows]
t=pa.concat_tables(ts,promote_options='default').replace_schema_metadata(None);pq.write_table(t,typ+'.parquet');print('OK',typ,t.num_rows,flush=True)
