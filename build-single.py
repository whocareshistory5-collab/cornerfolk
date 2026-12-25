# Makes the one-file version for GitHub Pages:  python3 build-single.py path/to/mqtt.min.js output.html
import base64, os, sys
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
rd = lambda f: open(os.path.join(here, f), encoding='utf-8').read()
b64 = lambda f: base64.b64encode(open(os.path.join(here, f), 'rb').read()).decode()
def swap(s, a, b):
    assert s.count(a) == 1, a
    return s.replace(a, b)
app = swap(rd('app.js'), "new Worker('engine.js')", "new Worker(URL.createObjectURL(new Blob([document.getElementById('engine').textContent], { type: 'text/javascript' })))")
mqtt = open(sys.argv[1], encoding='utf-8').read().replace('</script', '<\\/script').replace('<!--', '<\\!--')
page = swap(rd('index.html'), 'url(grandstander.woff2)', 'url(data:font/woff2;base64,' + b64('grandstander.woff2') + ')')
SITE = 'https://whocareshistory5-collab.github.io/cornerfolk/'
page = swap(page, '<meta name="theme-color"', f'''<meta name="description" content="A corner-to-corner board game for 2 to 4 players. Play the bots, share one device, or play friends online.">
<meta property="og:type" content="website"><meta property="og:title" content="Cornerfolk"><meta property="og:url" content="{SITE}">
<meta property="og:description" content="Fill the board with your folk. Play the bots or your friends."><meta property="og:image" content="{SITE}share.png"><meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-apple.png">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Cornerfolk"><meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="theme-color"''')
page = swap(page, '<script src="engine.js"></script>', '<script id="engine">\n' + rd('engine.js') + '</script>')
page = swap(page, '<script src="app.js"></script>', '<!-- MQTT.js, MIT License, github.com/mqttjs/MQTT.js -->\n<script>' + mqtt + '</script>\n<script>\n' + rd('relay.js') + '</script>\n<script>\n' + app + '</script>')
open(sys.argv[2], 'w', encoding='utf-8').write(page)
print(len(page), 'characters')
