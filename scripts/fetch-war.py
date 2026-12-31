#!/usr/bin/env python3
"""GitHub Actions 定时抓取 yetone / localhost_4173 最新帖，写入 data.json。
通道 FxEmbed 免登录接口，与本地 xkit 相同。无新帖则不改文件。"""
import json, pathlib, urllib.request
OUT = pathlib.Path(__file__).resolve().parent.parent / "data.json"
def fetch(handle):
    url = f"https://api.fxtwitter.com/2/profile/{handle}/statuses?count=40&with_replies=1"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; reliquary-archive/1.0)", "Accept": "application/json"})
    import time
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                d = json.load(r)
            if d.get("code") == 200 and d.get("results"):
                return d
            last = d.get("code")
        except Exception as e:
            last = e
        time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"FxEmbed transient failure: {last}")
def main():
    data = {"updated_at": None, "posts": []}
    if OUT.exists():
        data = json.loads(OUT.read_text())
    seen = {p["id"] for p in data["posts"]}
    added = 0
    for handle in ["yetone", "localhost_4173"]:
        try:
            raw = fetch(handle)
        except Exception as e:
            print(handle, "fetch failed", e); continue
        for p in raw.get("results", []):
            pid = str(p.get("id", ""))
            if not pid or pid in seen:
                continue
            text = p.get("text", "")
            if not any(k in text for k in ["Ichor", "Grace", "ichor", "grace", "Blood", "blood"]):
                continue
            data["posts"].append({"id": pid, "author": handle, "text": text,
                                  "created_at": p.get("created_at"),
                                  "url": f"https://x.com/{handle}/status/{pid}"})
            seen.add(pid); added += 1
    if added:
        import datetime
        data["updated_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        data["posts"].sort(key=lambda x: x["id"], reverse=True)
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    print(f"added {added}")
if __name__ == "__main__":
    main()
