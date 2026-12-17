#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
从飞书「2026WWA」迁移 BH4GAA 的 2026 年 1 月数据到 PocketBase。

步骤：
1. 创建（或复用）BH4GAA 用户
2. 创建「2026-01」活动
3. 逐条导入 wwa_logs（8 个波段完整迁移）

飞书列顺序（13 列）：
  0=日期, 1=15米, 2=30米, 3=得分, 4=80米, 5=17米, 6=12米, 7=20米, 8=40米, 9=QSO, 10=mode, 11=10米, 12=所属呼号
映射到 wwa_logs 波段字段：
  band80=列4, band40=列8, band30=列2, band20=列7, band17=列5, band15=列1, band12=列6, band10=列11
"""
import json
import os
import sys
import urllib.request
import urllib.error

PB_URL = "http://127.0.0.1:8199"
FEISHU_JSON = "/tmp/wwa_feishu_all.json"

CALLSIGN = os.environ.get("MIGRATE_CALLSIGN", "BH4GAA")
# 迁移用户的初始密码只从环境变量读取，勿写入仓库
PASSWORD = os.environ.get("MIGRATE_PASSWORD", "")
EVENT_NAME = os.environ.get("MIGRATE_EVENT", "2026-01")
if not PASSWORD:
    sys.exit("请先设置 MIGRATE_PASSWORD 环境变量（迁移用户的初始密码）")


def api(method, path, data=None, token=None):
    url = PB_URL + path
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        return json.loads(e.read())


def main():
    d = json.load(open(FEISHU_JSON))["data"]
    rows = d["data"]

    # 1. 检查/创建 BH4GAA 用户（用登录尝试判断是否已存在）
    email = f"{CALLSIGN.lower()}@wwa.local"
    print(f"1. 检查用户 {CALLSIGN} ...")
    user_id = None
    # 先尝试登录，成功说明用户已存在
    auth = api("POST", "/api/collections/users/auth-with-password", {
        "identity": email,
        "password": PASSWORD,
    })
    if auth.get("token"):
        user_id = auth["record"]["id"]
        print(f"   已存在用户（登录成功），id={user_id}")
    else:
        created = api("POST", "/api/collections/users/records", {
            "email": email,
            "password": PASSWORD,
            "passwordConfirm": PASSWORD,
            "callsign": CALLSIGN,
            "name": CALLSIGN,
        })
        if "id" not in created:
            print(f"   创建用户失败: {created}")
            sys.exit(1)
        user_id = created["id"]
        print(f"   已创建用户，id={user_id}")
        # 重新登录拿 token
        auth = api("POST", "/api/collections/users/auth-with-password", {
            "identity": email,
            "password": PASSWORD,
        })

    # 2. 拿 token（后续创建活动、日志都需要登录态）
    token = auth.get("token")
    if not token:
        print(f"   登录失败: {auth}")
        sys.exit(1)
    print(f"   已登录 {CALLSIGN}")

    # 3. 检查/创建 2026-01 活动
    print(f"3. 检查活动 {EVENT_NAME} ...")
    events = api("GET", f"/api/collections/events/records?filter=(name='{EVENT_NAME}')", token=token)
    event_id = None
    if events.get("items"):
        event_id = events["items"][0]["id"]
        print(f"   已存在活动，id={event_id}")
    else:
        ev = api("POST", "/api/collections/events/records", {
            "name": EVENT_NAME,
            "start_date": "2026-01-01",
            "end_date": "2026-01-31",
            "hidden_bands": "",  # 2026 年 WARC 波段仍合法，全部显示
        }, token=token)
        if "id" not in ev:
            print(f"   创建活动失败: {ev}")
            sys.exit(1)
        event_id = ev["id"]
        print(f"   已创建活动，id={event_id}")

    # 4. 迁移日志
    # 飞书列 -> 波段字段映射
    band_map = {
        4: "band80", 8: "band40", 2: "band30", 7: "band20",
        5: "band17", 1: "band15", 6: "band12", 11: "band10",
    }
    print(f"3. 开始迁移 {len(rows)} 条记录 ...")
    ok = 0
    skipped = 0
    for i, r in enumerate(rows):
        date = r[0][:10]  # 2026-01-01
        mode_val = r[10]
        mode = mode_val[0] if isinstance(mode_val, list) and mode_val else mode_val

        payload = {
            "date": date,
            "mode": mode,
            "user": user_id,
            "event": event_id,
        }
        for col, band_key in band_map.items():
            v = r[col]
            payload[band_key] = str(v).strip() if v else ""

        # 检查是否已存在（按 user+date+mode 去重，避免重复迁移）
        dup_check = api("GET",
            f"/api/collections/wwa_logs/records?filter=(user='{user_id}'%26%26date='{date}'%26%26mode='{mode}')")
        if dup_check.get("totalItems", 0) > 0:
            skipped += 1
            continue

        created = api("POST", "/api/collections/wwa_logs/records", payload, token)
        if "id" in created:
            ok += 1
        else:
            print(f"   第 {i+1} 条失败: {created}")
            sys.exit(1)

    print(f"   完成：新增 {ok} 条，跳过 {skipped} 条（已存在）")
    print(f"\n✅ 迁移完成！用户 {CALLSIGN}（初始密码 {PASSWORD}），活动 {EVENT_NAME}，共 {ok} 条日志")


if __name__ == "__main__":
    main()
