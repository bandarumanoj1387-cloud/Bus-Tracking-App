"""
MetroPulse — Lightweight Local Development HTTP Server
Runs without any third-party dependencies using standard library http.server.
"""

import http.server
import socketserver
import os
import sys
import webbrowser

PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        # Enable CORS and prevent aggressive browser caching during local dev
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

def main():
    os.chdir(DIRECTORY)
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        url = f"http://localhost:{PORT}"
        print(f"\n=======================================================")
        print(f" MetroPulse Bus Route & Traffic Map Server Started")
        print(f" Access URL: {url}")
        print(f" Serving Directory: {DIRECTORY}")
        print(f" Press Ctrl+C to stop the server")
        print(f"=======================================================\n")
        try:
            # Optionally attempt to open default browser
            if "--open" in sys.argv:
                webbrowser.open(url)
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server. Goodbye!")

if __name__ == "__main__":
    main()
