from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import sys
class IndividualAlbums(SimpleHTTPRequestHandler):
    def list_directory(self,path):
        self.send_error(404,'Abra o endereço individual do álbum.');return None
root=Path(sys.argv[1]).resolve();port=int(sys.argv[2]) if len(sys.argv)>2 else 4182
print(f'Prévia local disponível em http://localhost:{port}/; use o endereço individual do álbum.',flush=True)
ThreadingHTTPServer(('127.0.0.1',port),partial(IndividualAlbums,directory=str(root))).serve_forever()
