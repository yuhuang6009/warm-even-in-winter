"""
update_projects.py —— 从 GitHub 自动同步项目列表到 data/projects.json

用法：
    python update_projects.py

原理：
    1. 调 GitHub 公开 API 拉取指定用户的仓库列表
    2. 过滤：跳过 fork 仓库、跳过没有 description 的仓库
    3. 对每个仓库调 /languages 接口，取前 3 名语言作为标签
    4. 备份旧文件为 projects.json.bak，然后写入新的 projects.json
    5. 网站后端每次请求都会重读 JSON，所以浏览器刷新即可看到更新
"""

import json
import os
import shutil
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

# 部分网络环境（公司/校园网有 SSL 审查）下 Python 自带的证书包会验证失败，
# truststore 改用操作系统自带的证书库来验证，能解决 CERTIFICATE_VERIFY_FAILED
try:
    import truststore
    truststore.inject_into_ssl()
except ImportError:
    pass  # 没装也不影响，证书正常的环境本来就能跑


# ---------- 配置 ----------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")  # 可选：在 .env 里放 GITHUB_TOKEN 提高 API 限额

GITHUB_USER = "yuhuang6009"          # 你的 GitHub 用户名
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")  # 可选，没有也能用（60 次/小时）

REPOS_URL = f"https://api.github.com/users/{GITHUB_USER}/repos"
OUTPUT_FILE = BASE_DIR / "data" / "projects.json"
BACKUP_FILE = BASE_DIR / "data" / "projects.json.bak"

MAX_DESC_LEN = 80    # 描述超过这个长度就截断（卡片放不下太长文本）
MAX_TAGS = 3         # 最多保留几个语言标签
SKIP_FORKS = True    # 跳过 fork 的仓库（不是自己的项目）

# 按主要语言分配 emoji，没在表里的用默认 🌸
LANG_EMOJI = {
    "Python": "🐍",
    "JavaScript": "✨",
    "TypeScript": "📘",
    "HTML": "🌐",
    "CSS": "🎨",
    "Jupyter Notebook": "📓",
    "C": "⚙️",
    "C++": "🛠️",
    "Java": "☕",
    "Go": "🐹",
    "Rust": "🦀",
    "Vue": "💚",
    "Shell": "🐚",
}

# 卡片颜色轮换
COLORS = ["amber", "pink", "cream"]


# ---------- 网络请求 ----------

def make_headers() -> dict:
    """GitHub API 要求必须带 User-Agent；有 Token 就带上提额"""
    headers = {
        "User-Agent": "anime-portfolio-sync",
        "Accept": "application/vnd.github+json",
    }
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"
    return headers


def fetch_repos(client: httpx.Client) -> list[dict]:
    """拉取用户的公开仓库列表（按最近更新排序）"""
    resp = client.get(REPOS_URL, params={"per_page": 100, "sort": "updated"})

    if resp.status_code == 404:
        sys.exit(f"错误：找不到 GitHub 用户「{GITHUB_USER}」，检查用户名拼写")
    if resp.status_code == 403 and resp.headers.get("X-RateLimit-Remaining") == "0":
        reset = resp.headers.get("X-RateLimit-Reset", "?")
        sys.exit(f"错误：GitHub API 限额用完了（每小时 60 次），重置时间戳：{reset}\n"
                 f"   提示：在 .env 里加 GITHUB_TOKEN 可以把限额提到 5000 次/小时")
    resp.raise_for_status()
    return resp.json()


def fetch_languages(client: httpx.Client, repo_full_name: str) -> list[str]:
    """拉取单个仓库的语言占比，按字节数从多到少返回语言名列表"""
    try:
        resp = client.get(f"https://api.github.com/repos/{repo_full_name}/languages")
        if resp.status_code != 200:
            return []
        # 返回格式：{"Python": 12345, "HTML": 678}，按字节数排序取前几名
        langs = sorted(resp.json().items(), key=lambda kv: kv[1], reverse=True)
        return [name for name, _ in langs[:MAX_TAGS]]
    except httpx.RequestError:
        return []  # 语言拉取失败不致命，标签留空即可


# ---------- 数据转换 ----------

def truncate(text: str, max_len: int) -> str:
    """超长描述截断，避免卡片被撑爆"""
    text = " ".join(text.split())  # 把换行/多余空白压成一行
    return text if len(text) <= max_len else text[:max_len].rstrip() + "…"


def repo_to_card(repo: dict, index: int, languages: list[str]) -> dict:
    """把 GitHub 仓库 JSON 转换成网站卡片格式"""
    primary_lang = repo.get("language") or (languages[0] if languages else None)

    return {
        "id": index + 1,
        "title": repo["name"],
        "subtitle": f"{primary_lang} Project" if primary_lang else "Personal Repo",
        "emoji": LANG_EMOJI.get(primary_lang, "🌸"),
        "description": truncate(repo["description"], MAX_DESC_LEN),
        "tags": languages,
        "link": repo["html_url"],
        "color": COLORS[index % len(COLORS)],
    }


# ---------- 主流程 ----------

def main():
    print(f"开始从 GitHub 同步 @{GITHUB_USER} 的项目…\n")

    with httpx.Client(headers=make_headers(), timeout=30) as client:
        repos = fetch_repos(client)
        print(f"共找到 {len(repos)} 个公开仓库")

        cards = []
        skipped = {"fork": 0, "no_desc": 0}

        for repo in repos:
            if SKIP_FORKS and repo.get("fork"):
                skipped["fork"] += 1
                continue
            if not repo.get("description"):
                skipped["no_desc"] += 1
                continue

            languages = fetch_languages(client, repo["full_name"])
            # 如果 /languages 为空但仓库有主语言，至少保留主语言标签
            if not languages and repo.get("language"):
                languages = [repo["language"]]

            cards.append(repo_to_card(repo, len(cards), languages))
            print(f"   - {repo['name']} -> 标签: {languages or ['（无）']}")

    print(f"\n跳过：{skipped['fork']} 个 fork，{skipped['no_desc']} 个无描述")

    if not cards:
        sys.exit("没有可同步的仓库（都需要有 description 哦），projects.json 未改动")

    # 备份旧文件再写入
    if OUTPUT_FILE.exists():
        shutil.copy(OUTPUT_FILE, BACKUP_FILE)
        print(f"旧数据已备份到 {BACKUP_FILE.name}")

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(cards, f, ensure_ascii=False, indent=2)

    print(f"\n已写入 {len(cards)} 个项目到 data/projects.json")
    print("打开 http://127.0.0.1:8000/projects 按 F5 刷新即可看到！")


if __name__ == "__main__":
    try:
        main()
    except httpx.RequestError as e:
        sys.exit(f"错误：网络连接失败：{e}\n   检查一下网络/代理后再试")
