#!/usr/bin/env python3
"""GitHub Actions 定时抓取战报帖，写入 data.json。

相关性判定（两级）：
- 高置信：作者谈对方语言 / 对比基准 / 自家版本发布 → 直接进 data.json 展示
- 低置信：只提到自家语言名、无对比无版本 → 进 candidates.json 等人工/Muse 复核，不展示
通道 FxEmbed 免登录接口。无新帖则不改文件。"""
import json, pathlib, re, time, urllib.request, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT, CAND = ROOT / "data.json", ROOT / "candidates.json"
RIVAL = {"yetone": ["grace", "blood"], "localhost_4173": ["ichor", "blood"]}
SELF = {"yetone": ["ichor"], "localhost_4173": ["grace"]}
WAR_WORDS = ["benchmark", "bench", "vs", "遥遥领先", "反杀", "全胜", "几何", "abba",
             "bit-exact", "elf", "自举", "性能对比", "压测", "战报"]
VERSION = re.compile(r"\bv?\d+\.\d+\.\d+\b")
def fetch(handle):
    url = f"https://api.fxtwitter.com/2/profile/{handle}/statuses?count=40&with_replies=1"
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; reliquary-archive/1.0)",
        "Accept": "application/json"})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                d = json.load(r)
            if d.get("code") == 200 and d.get("results"):
                return d["results"]
            last = d.get("code")
        except Exception as e:
            last = e
        time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"FxEmbed transient failure: {last}")
def classify(handle, text):
    t = text.lower()
    rival = any(w in t for w in RIVAL[handle])
    self_ = any(w in t for w in SELF[handle])
    war = any(w in t for w in WAR_WORDS)
    ver = bool(VERSION.search(t))
    if rival and (self_ or war or ver):
        return "high"      # 谈对方 + 对比/版本 → 战报
    if self_ and war:
        return "high"      # 自家版本 + 战报词 → 发布战报
    if rival or self_:
        return "candidate" # 只提名字 → 待复核
    return None
def load(p, default):
    return json.loads(p.read_text()) if p.exists() else default
def main():
    data = load(OUT, {"updated_at": None, "posts": []})
    cand = load(CAND, {"candidates": []})
    seen = {p["id"] for p in data["posts"]} | {p["id"] for p in cand["candidates"]}
    added = queued = 0
    for handle in ["yetone", "localhost_4173"]:
        try:
            results = fetch(handle)
        except Exception as e:
            print(handle, "fetch failed", e); continue
        for p in results:
            pid, text = str(p.get("id", "")), p.get("text", "")
            if not pid or pid in seen:
                continue
            level = classify(handle, text)
            if not level:
                continue
            item = {"id": pid, "author": handle, "text": text,
                    "created_at": p.get("created_at"),
                    "url": f"https://x.com/{handle}/status/{pid}"}
            seen.add(pid)
            if level == "high":
                data["posts"].append(item); added += 1
            else:
                cand["candidates"].append(item); queued += 1
    if added:
        data["updated_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        data["posts"].sort(key=lambda x: x["id"], reverse=True)
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    if queued:
        cand["candidates"].sort(key=lambda x: x["id"], reverse=True)
        CAND.write_text(json.dumps(cand, ensure_ascii=False, indent=1))
    print(f"added {added}, candidates {queued}")
if __name__ == "__main__":
    main()
