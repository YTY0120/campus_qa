"""Fallback: search the university's own public site when local knowledge has no answer.

Only https pages on ruc.edu.cn hosts are searched and fetched. Page text is treated as
untrusted data; the model must cite the page ids it actually used, and those ids are
checked against the pages handed to it.
"""
import html
import re
from concurrent.futures import ThreadPoolExecutor
from time import perf_counter
from urllib.parse import urlsplit

import httpx

SEARCH_URL = 'https://www.ruc.edu.cn/open-proxy/search/v1/contents'
SITE_NAME = '中国人民大学官网站内搜索'
HEADERS = {'User-Agent': 'Mozilla/5.0 (campus-qa course demo; low-volume site search)'}
MAX_PAGE_BYTES = 1_500_000
MAX_PAGE_CHARS = 2400
MAX_RESULTS = 5
MAX_FETCH = 3


class WebSearchError(RuntimeError):
    pass


def allowed_url(url):
    """https and a ruc.edu.cn host (the official domain) only."""
    try:
        parts = urlsplit(url)
    except ValueError:
        return False
    host = (parts.hostname or '').lower()
    return parts.scheme == 'https' and (host == 'ruc.edu.cn' or host.endswith('.ruc.edu.cn'))


def plain(text):
    text = re.sub(r'<[^>]+>', '', text or '')
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()


def result_url(row):
    """Mirror the official search page's link rule; reject anything off the official domain."""
    if row.get('isOutLink') not in (0, '0', None, False):
        url = (row.get('outLinkUrl') or '').strip()
    else:
        path = str(row.get('url') or '').lstrip('/')
        if not re.fullmatch(r'[\w./-]+\.html?', path):
            return None
        app_ids = row.get('appId') or []
        host = 'www.ruc.edu.cn' if len(app_ids) == 1 and str(app_ids[0]) != '30' else 'news.ruc.edu.cn'
        url = f'https://{host}/{path}'
    return url if allowed_url(url) else None


def search(keyword, client, size=MAX_RESULTS):
    body = {'category': '', 'fields': 'author,source,description,tags,content,title', 'pageNo': 1,
            'pageSize': size, 'keyword': keyword, 'orderBy': '_score', 'appId': '', 'order': 'desc',
            'source': '', 'author': '', 'campus': ''}
    response = client.post(SEARCH_URL, json=body)
    if response.status_code != 200:
        raise WebSearchError(f'官网搜索返回 HTTP {response.status_code}')
    data = response.json()
    if not isinstance(data, dict) or not data.get('result') or not isinstance(data.get('data'), dict):
        raise WebSearchError('官网搜索响应格式异常')
    results = []
    for row in data['data'].get('rows') or []:
        if not isinstance(row, dict):
            continue
        url = result_url(row)
        title = plain(row.get('title'))
        if not url or not title:
            continue
        results.append(dict(title=title, url=url, date=str(row.get('contentDate') or '')[:10],
                            site=plain(row.get('dataSource')) or '中国人民大学',
                            snippet=plain(row.get('description'))[:300]))
    return results


_CONTAINERS = ('page-content', 'article-content', 'v_news_content', 'wp_articlecontent', 'news-content', 'content')


def focus(text, terms=()):
    """Keep MAX_PAGE_CHARS around the first mention of a search term (long pages bury the topic)."""
    if len(text) <= MAX_PAGE_CHARS:
        return text
    hits = [text.find(t) for t in terms if t and t in text]
    start = max(0, min(hits) - MAX_PAGE_CHARS // 4) if hits else 0
    return text[start:start + MAX_PAGE_CHARS]


def extract_text(page, terms=()):
    page = re.sub(r'(?is)<!--.*?-->|<(script|style|noscript)\b.*?</\1>', ' ', page)
    for name in _CONTAINERS:
        match = re.search(r'(?is)<div[^>]+class="[^"]*\b' + re.escape(name) + r'\b[^"]*"[^>]*>(.*)', page)
        if match:
            text = plain(re.sub(r'(?i)<(br|/p|/div|/li|/h\d)\b[^>]*>', '\n', match.group(1)[:200000]))
            if len(text) > 80:
                return focus(text, terms)
    body = re.search(r'(?is)<body\b[^>]*>(.*)</body>', page)
    return focus(plain(body.group(1) if body else page), terms)


def fetch_text(url, client, terms=()):
    if not allowed_url(url):
        return ''
    with client.stream('GET', url, timeout=httpx.Timeout(6, connect=4)) as response:
        if response.status_code != 200 or not allowed_url(str(response.url)):
            return ''
        if 'html' not in response.headers.get('content-type', 'text/html'):
            return ''
        chunks, size = [], 0
        for chunk in response.iter_bytes():
            size += len(chunk)
            if size > MAX_PAGE_BYTES:
                break
            chunks.append(chunk)
    raw = b''.join(chunks)
    return extract_text(raw.decode(response.encoding or 'utf-8', errors='replace'), terms)


def gather(keywords, client=None):
    """Search keyword groups in order until hits appear; fetch the top pages' text."""
    owned = client is None
    client = client or httpx.Client(timeout=httpx.Timeout(12, connect=6), headers=HEADERS, follow_redirects=True)
    started = perf_counter()
    try:
        results, used_keyword = [], None
        for keyword in keywords:
            hits = search(keyword, client)
            known = {r['url'] for r in results}
            results += [r for r in hits if r['url'] not in known]
            if hits and used_keyword is None:
                used_keyword = keyword
            if len(results) >= MAX_FETCH:
                break
        results = results[:MAX_RESULTS]
        search_ms = (perf_counter() - started) * 1000
        fetch_started = perf_counter()
        top = results[:MAX_FETCH]

        terms = [t for k in keywords for t in k.split()]

        def read(item):
            try:
                return fetch_text(item['url'], client, terms)
            except httpx.HTTPError:
                return ''
        with ThreadPoolExecutor(max_workers=MAX_FETCH) as pool:
            texts = list(pool.map(read, top))
        pages = []
        for index, (item, text) in enumerate(zip(top, texts), 1):
            content = text or item['snippet']
            if content:
                pages.append(dict(item, web_id=f'W{index}', content=content, full_text=bool(text)))
        return dict(pages=pages, keyword=used_keyword, result_count=len(results),
                    search_ms=search_ms, fetch_ms=(perf_counter() - fetch_started) * 1000)
    except (httpx.HTTPError, ValueError) as exc:
        raise WebSearchError(f'官网搜索暂不可用：{type(exc).__name__}') from None
    finally:
        if owned:
            client.close()
