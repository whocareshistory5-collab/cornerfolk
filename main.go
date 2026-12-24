// Cornerfolk: one small program that shows the game and hosts rooms.
//
//	cornerfolk            opens the game in its own window; people on the same network can join
//	cornerfolk -serve     runs as a plain web server (uses $PORT if set), for hosting online
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed web
var web embed.FS

const (
	defaultPort = 7420
	maxRooms    = 5000
	maxLog      = 3000
	idleRoom    = 12 * time.Hour
)

// The server keeps each room's entries in order and stamps who sent them.
// The rules run in every player's copy of the game, which ignores illegal entries.
type entry struct {
	By string          `json:"by"`
	At int64           `json:"at"`
	A  json.RawMessage `json:"a"`
}
type event struct {
	N int   `json:"n"`
	E entry `json:"e"`
}
type room struct {
	log  []entry
	subs map[chan event]bool
	used time.Time
}

var (
	mu    sync.Mutex
	rooms = map[string]*room{}
	live  atomic.Int64
	last  atomic.Int64
	local bool
	port  int
)

type body struct {
	Key string          `json:"key"`
	A   json.RawMessage `json:"a"`
}

func playerID(key string) string {
	h := sha256.Sum256([]byte("cornerfolk" + key))
	return hex.EncodeToString(h[:6])
}
func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, code int, msg string) {
	reply(w, code, map[string]string{"error": msg})
}

// Requiring a JSON content type keeps other websites from posting here.
func read(w http.ResponseWriter, r *http.Request) (b body, action string, ok bool) {
	if r.Method != "POST" || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		fail(w, 405, "Not allowed.")
		return
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048)).Decode(&b) != nil || len(b.Key) < 16 {
		fail(w, 400, "That request made no sense.")
		return
	}
	var t struct {
		T string `json:"t"`
	}
	if len(b.A) > 0 && json.Unmarshal(b.A, &t) != nil {
		fail(w, 400, "That request made no sense.")
		return
	}
	return b, t.T, true
}
func newCode() string {
	const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
	b := make([]byte, 5)
	rand.Read(b)
	for i := range b {
		b[i] = abc[int(b[i])%len(abc)]
	}
	return string(b)
}

func createRoom(w http.ResponseWriter, r *http.Request) {
	b, t, ok := read(w, r)
	if !ok {
		return
	}
	if t != "new" {
		fail(w, 400, "A room starts with a new game.")
		return
	}
	mu.Lock()
	defer mu.Unlock()
	if len(rooms) >= maxRooms {
		fail(w, 503, "The server is full. Try again later.")
		return
	}
	code := newCode()
	for rooms[code] != nil {
		code = newCode()
	}
	rooms[code] = &room{log: []entry{{playerID(b.Key), time.Now().UnixMilli(), b.A}}, subs: map[chan event]bool{}, used: time.Now()}
	reply(w, 200, map[string]string{"code": code})
}

func roomAPI(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/rooms/"), "/")
	code := strings.ToUpper(parts[0])
	if len(parts) == 2 && parts[1] == "events" {
		watch(w, r, code)
		return
	}
	b, _, ok := read(w, r)
	if !ok {
		return
	}
	mu.Lock()
	defer mu.Unlock()
	rm := rooms[code]
	if rm == nil {
		fail(w, 404, "There is no room with that code.")
		return
	}
	if len(rm.log) >= maxLog {
		fail(w, 409, "This room has run its course. Open a new one.")
		return
	}
	e := entry{playerID(b.Key), time.Now().UnixMilli(), b.A}
	rm.log = append(rm.log, e)
	rm.used = time.Now()
	for ch := range rm.subs {
		select {
		case ch <- event{len(rm.log) - 1, e}:
		default: // too slow: drop it, and the browser reconnects for a fresh copy
			delete(rm.subs, ch)
			close(ch)
		}
	}
	reply(w, 200, map[string]bool{"ok": true})
}

func stream(w http.ResponseWriter) (http.Flusher, bool) {
	f, ok := w.(http.Flusher)
	if !ok {
		fail(w, 500, "Streaming is not supported.")
		return nil, false
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no")
	return f, true
}
func watch(w http.ResponseWriter, r *http.Request, code string) {
	mu.Lock()
	rm := rooms[code]
	if rm == nil {
		mu.Unlock()
		fail(w, 404, "There is no room with that code.")
		return
	}
	ch := make(chan event, 64)
	rm.subs[ch] = true
	all, _ := json.Marshal(map[string]any{"all": rm.log})
	mu.Unlock()
	live.Add(1)
	defer func() {
		mu.Lock()
		delete(rm.subs, ch)
		mu.Unlock()
		last.Store(time.Now().Unix())
		live.Add(-1)
	}()
	f, ok := stream(w)
	if !ok {
		return
	}
	fmt.Fprintf(w, "retry: 1500\ndata: %s\n\n", all)
	f.Flush()
	beat := time.NewTicker(20 * time.Second)
	defer beat.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-beat.C:
			fmt.Fprint(w, ": still here\n\n")
		case ev, open := <-ch:
			if !open {
				return
			}
			j, _ := json.Marshal(ev)
			fmt.Fprintf(w, "data: %s\n\n", j)
		}
		f.Flush()
	}
}

// The window holds this open, so the program knows when it can close itself.
func alive(w http.ResponseWriter, r *http.Request) {
	f, ok := stream(w)
	if !ok {
		return
	}
	live.Add(1)
	defer func() { last.Store(time.Now().Unix()); live.Add(-1) }()
	for {
		fmt.Fprint(w, ": hello\n\n")
		f.Flush()
		select {
		case <-r.Context().Done():
			return
		case <-time.After(20 * time.Second):
		}
	}
}

func lanURLs() []string {
	out := []string{}
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil { // sends nothing; asks which address would be used
		if a, ok := c.LocalAddr().(*net.UDPAddr); ok && !a.IP.IsLoopback() {
			out = append(out, fmt.Sprintf("http://%s:%d/", a.IP, port))
		}
		c.Close()
	}
	return out
}

func tidy() {
	for range time.Tick(10 * time.Minute) {
		mu.Lock()
		for c, r := range rooms {
			if len(r.subs) == 0 && time.Since(r.used) > idleRoom {
				delete(rooms, c)
			}
		}
		mu.Unlock()
	}
}

func handler() http.Handler {
	files, _ := fs.Sub(web, "web")
	static := http.FileServer(http.FS(files))
	mux := http.NewServeMux()
	mime.AddExtensionType(".js", "text/javascript")
	mime.AddExtensionType(".webmanifest", "application/manifest+json")
	mux.HandleFunc("/api/info", func(w http.ResponseWriter, r *http.Request) {
		v := map[string]any{"app": "cornerfolk", "local": local, "lan": []string{}}
		if local {
			v["lan"] = lanURLs()
		}
		reply(w, 200, v)
	})
	mux.HandleFunc("/api/id", func(w http.ResponseWriter, r *http.Request) {
		if b, _, ok := read(w, r); ok {
			reply(w, 200, map[string]string{"id": playerID(b.Key)})
		}
	})
	mux.HandleFunc("/api/rooms", createRoom)
	mux.HandleFunc("/api/rooms/", roomAPI)
	mux.HandleFunc("/api/alive", alive)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-cache")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
		static.ServeHTTP(w, r)
	})
	return mux
}

// openWindow uses an installed browser in app mode, which looks like a normal program window.
func openWindow(url string) {
	var tries []string
	switch runtime.GOOS {
	case "windows":
		for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
			if d := os.Getenv(v); d != "" {
				tries = append(tries, filepath.Join(d, `Microsoft\Edge\Application\msedge.exe`), filepath.Join(d, `Google\Chrome\Application\chrome.exe`))
			}
		}
	case "darwin":
		tries = []string{"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"}
	default:
		for _, n := range []string{"google-chrome", "chromium", "chromium-browser", "microsoft-edge"} {
			if p, err := exec.LookPath(n); err == nil {
				tries = append(tries, p)
			}
		}
	}
	args := []string{"--app=" + url, "--window-size=1180,820", "--no-first-run", "--no-default-browser-check"}
	if d, err := os.UserConfigDir(); err == nil {
		args = append(args, "--user-data-dir="+filepath.Join(d, "Cornerfolk"))
	}
	for _, p := range tries {
		if _, err := os.Stat(p); err == nil && exec.Command(p, args...).Start() == nil {
			return
		}
	}
	switch runtime.GOOS {
	case "windows":
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		exec.Command("open", url).Start()
	default:
		exec.Command("xdg-open", url).Start()
	}
}

func isOurs(p int) bool {
	c := http.Client{Timeout: time.Second}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/info", p))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	var v struct {
		App   string `json:"app"`
		Local bool   `json:"local"`
	}
	return json.NewDecoder(r.Body).Decode(&v) == nil && v.App == "cornerfolk" && v.Local
}

func main() {
	serve := flag.Bool("serve", false, "run as a web server without opening a window")
	quiet := flag.Bool("no-window", false, "do not open a window")
	p := flag.Int("port", defaultPort, "port to use")
	flag.Parse()
	port = *p
	if v, err := strconv.Atoi(os.Getenv("PORT")); err == nil && *serve {
		port = v
	}
	local = !*serve
	ln, err := net.Listen("tcp", fmt.Sprintf(":%d", port))
	if err != nil && local {
		if isOurs(port) { // already running: just show another window
			openWindow(fmt.Sprintf("http://127.0.0.1:%d/", port))
			return
		}
		ln, err = net.Listen("tcp", ":0")
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "Could not start:", err)
		os.Exit(1)
	}
	port = ln.Addr().(*net.TCPAddr).Port
	fmt.Printf("Cornerfolk is running at http://127.0.0.1:%d/\n", port)
	go tidy()
	if local {
		if !*quiet {
			openWindow(fmt.Sprintf("http://127.0.0.1:%d/", port))
		}
		last.Store(time.Now().Unix() + 100)
		go func() { // close once every window has been shut for a little while
			for range time.Tick(2 * time.Second) {
				if live.Load() == 0 && time.Now().Unix()-last.Load() > 20 {
					os.Exit(0)
				}
			}
		}()
	}
	srv := &http.Server{Handler: handler(), ReadHeaderTimeout: 10 * time.Second}
	fmt.Fprintln(os.Stderr, srv.Serve(ln))
}
