# Makes the one-file version for GitHub Pages:  python3 build-single.py path/to/mqtt.min.js output.html
import base64, os, sys
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
rd = lambda f: open(os.path.join(here, f), encoding='utf-8').read()
b64 = lambda f: base64.b64encode(open(os.path.join(here, f), 'rb').read()).decode()
def swap(s, a, b):
    assert s.count(a) == 1, a
    return s.replace(a, b)
app = swap(rd('app.js'), "new Worker('engine.js')", "new Worker(URL.createObjectURL(new Blob([document.getElementById('engine').textContent], { type: 'text/javascript' })))")
app = swap(app, "i.href = 'icon.png'", "i.href = 'data:image/png;base64," + b64('icon.png') + "'")
mqtt = open(sys.argv[1], encoding='utf-8').read().replace('</script', '<\\/script').replace('<!--', '<\\!--')
page = swap(rd('index.html'), 'url(grandstander.woff2)', 'url(data:font/woff2;base64,' + b64('grandstander.woff2') + ')')
page = swap(page, '<script src="engine.js"></script>', '<script id="engine">\n' + rd('engine.js') + '</script>')
page = swap(page, '<script src="app.js"></script>', '<!-- MQTT.js, MIT License, github.com/mqttjs/MQTT.js -->\n<script>' + mqtt + '</script>\n<script>\n' + rd('relay.js') + '</script>\n<script>\n' + app + '</script>')
open(sys.argv[2], 'w', encoding='utf-8').write(page)
print(len(page), 'characters')
