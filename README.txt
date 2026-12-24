CORNERFOLK

PLAY
  Windows   Double-click Cornerfolk.exe. The program isn't code-signed, so Windows may
            warn you the first time: choose More info, then Run anyway.
  Mac       Apple chip: cornerfolk-mac-apple. Intel: cornerfolk-mac-intel.
            The first time, right-click it and choose Open. If macOS still refuses, allow it
            under System Settings > Privacy & Security.
  Linux     Run ./cornerfolk-linux (or cornerfolk-linux-arm on a Raspberry Pi and similar).
  Phones and tablets use the browser: join a room from a computer, or open a hosted copy.

The game opens in its own window using Edge or Chrome. Bots and shared-device games need no
internet. The program closes itself shortly after its last window does.

PLAY TOGETHER ON THE SAME WI-FI
  1. Choose Play online, then Open a room.
  2. Send the link shown. Friends open it in any browser on the same network.
  If Windows Firewall asks, allow private networks. Keep the host's window open while playing.

PLAY OVER THE INTERNET
  Put the program on a web host once, and anyone with the address can play on any device.
  The source folder has a Dockerfile that most hosts accept as it is (Render, Fly.io, Railway,
  or your own server). To run it without Docker:   cornerfolk -serve -port 8080
  Rooms are kept in memory, so restarting the server ends the games in progress. Run one copy.

BUILD IT YOURSELF
  Install Go 1.21 or later, then run:   go build
  web/engine.js  rules, scoring and bots
  web/app.js     screens, input and online rooms
  main.go        the window and the room server

The Grandstander typeface is used under the SIL Open Font License (FONT-LICENSE.txt).
