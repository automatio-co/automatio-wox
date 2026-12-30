"""Answers in place of automatio.ai while GitHub Actions opens the real Wox."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RESULT = """# Three standing desks

| Desk | Height | Price |
| --- | --- | --- |
| Desk A | 62 to 127 cm | 399 |
| Desk B | 70 to 120 cm | 289 |
| Desk C | 60 to 125 cm | 549 |

**Desk B** costs least. **Desk C** goes lowest and suits a small person best.
"""
jobs = [
    {"jobId": "job-1", "title": "Compare the prices of three standing desks", "status": "completed", "result": RESULT},
    {"jobId": "job-0", "title": "Find train times from Tallinn to Tartu", "status": "completed", "result": "The first train leaves at 6:14."},
]


class Handler(BaseHTTPRequestHandler):
    def answer(self, body):
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        print("GET", self.path, flush=True)
        if self.path.startswith("/api/v1/agent/jobs"):
            return self.answer({"jobs": [{key: job[key] for key in ("jobId", "title", "status")} for job in jobs]})
        self.answer(next(job for job in jobs if self.path.endswith(job["jobId"])))

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        print("POST", self.path, json.dumps(body), flush=True)
        jobs.insert(0, {"jobId": f"job-{len(jobs)}", "title": body.get("goal", ""), "status": "running", "result": None})
        self.answer({"jobId": jobs[0]["jobId"], "status": "running"})

    def log_message(self, *_):
        pass


ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
