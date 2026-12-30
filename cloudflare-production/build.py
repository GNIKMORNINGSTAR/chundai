from pathlib import Path
import json,re
p=Path(__file__).parent
auth=(p/'auth.mjs').read_text()
def module(name):
 s=(p/name).read_text();return re.sub(r'^import .*?;\n','',s,count=1,flags=re.M).replace('export ','')
parts=[auth,module('merge.mjs'),module('backend.mjs'),module('migration.mjs')]
# migration defines its own isObj/safe/arr, distinct from shared symbols.
for name,file in [('HTML','stage.html'),('LOGIN','login.html'),('SETUP','setup.html'),('PREVIEW_SHELL','preview-shell.html')]:
 parts.append('const '+name+'='+json.dumps((p/file).read_text(),ensure_ascii=False)+';')
parts.append('const OFFLINE_SW='+json.dumps((p/'offline-sw.js').read_text(),ensure_ascii=False)+';')
parts.append((p/'entry.mjs').read_text())
(p/'worker.mjs').write_text('\n'.join(parts))
