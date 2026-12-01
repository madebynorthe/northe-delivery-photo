from pathlib import Path
import json,sys,zipfile,urllib.request,urllib.parse,hashlib
root=Path(sys.argv[1]);base=sys.argv[2].rstrip('/');report=[]
for folder in sorted(p for p in root.iterdir() if (p/'album.json').exists()):
    album=json.loads((folder/'album.json').read_text());assert album['slug']==folder.name
    expected={p['filename']:(folder/p['original']).stat().st_size for p in album['photos']}
    with zipfile.ZipFile(folder/album['zip']) as z:
        assert {i.filename:i.file_size for i in z.infolist()}==expected
        assert len(z.infolist())==len(album['photos'])
        assert z.testzip() is None
    url=base+'/'+folder.name+'/'+urllib.parse.quote(album['zip'])
    with urllib.request.urlopen(urllib.request.Request(url,method='HEAD'),timeout=20) as response:
        assert response.status==200
        assert int(response.headers['Content-Length'])==(folder/album['zip']).stat().st_size
        assert 'zip' in response.headers['Content-Type']
    cover=next(p for p in album['photos'] if p['id']==album['cover'])
    with urllib.request.urlopen(base+'/'+folder.name+'/'+urllib.parse.quote(cover['original']),timeout=20) as response:
        assert response.status==200
        assert 'image/jpeg' in response.headers['Content-Type']
        downloaded=hashlib.sha256(response.read()).hexdigest()
    assert downloaded==hashlib.sha256((folder/cover['original']).read_bytes()).hexdigest()
    for photo in album['photos']:
        for key in ['thumb','preview','original']:assert (folder/photo[key]).is_file()
    report.append({'name':album['name'],'photos':len(album['photos']),'zipEntries':len(expected),'zipCRC':'passed','httpDownloads':'passed','originalHash':'passed'})
print(json.dumps(report,ensure_ascii=False,indent=2))
