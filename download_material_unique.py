import os
import re
import urllib.request
import time
import random

def ensure_dir(d):
    if not os.path.exists(d):
        os.makedirs(d)

def download_material_symbol(icon_name, save_path):
    if os.path.exists(save_path):
        return icon_name
        
    url = f"https://api.iconify.design/material-symbols/{icon_name}.svg?color=white&width=32&height=32"
    
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as response:
            svg_data = response.read().decode('utf-8')
            with open(save_path, 'w', encoding='utf-8') as f:
                f.write(svg_data)
        print(f"Downloaded: {icon_name}.svg")
        time.sleep(0.05)
        return icon_name
    except Exception as e:
        print(f"Failed to find material symbol for '{icon_name}': {e}")
        return None

def process_html_files():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    icons_dir = '/Users/beck/movie-navigation/assets/icons/material'
    ensure_dir(icons_dir)
    
    # A massive dictionary mapping specific site names or keywords to unique Material Symbols
    keyword_map = {
        # Yingshi (Movies)
        '看片狂人': 'local-fire-department', 'libvio': 'live-tv', '在线之家': 'cottage', '缘觉': 'explore',
        '追影猫': 'cruelty-free', '网飞猫': 'smart-display', '修罗': 'swords', '爱壹帆': 'sailing',
        'freeok': 'task-alt', '欧乐': 'globe-uk', '泥巴': 'coffee', '华人': 'groups', '映像星球': 'planet',
        '4khdr': '4k', '低端': 'high-quality', '厂长': 'factory', 'btnull': 'download', '爱看机器人': 'smart-toy',
        '555': 'theater-comedy', 'fmhy': 'language', 'bt之家': 'stadium', '硬核': 'hardware', 'bt影视': 'rebase',
        '片库': 'video-library', '努努': 'child-care', 'zxzj': 'home-max', '美剧鸟': 'flutter-dash',
        '星辰': 'stars', '茶杯狐': 'emoji-nature', '鸭奈飞': 'water-drop', '大师兄': 'sports-martial-arts',
        '无名': 'person-off', '小宝': 'child-friendly', '天天': 'today', '全民': 'public', '影院': 'theaters',
        '电影': 'movie', '影视': 'subscriptions', '追剧': 'dynamic-feed',
        
        # Dongman (Anime)
        '蜜柑': 'citrus', 'age': 'timer', '樱花': 'local-florist', '风车': 'cyclone', '哔哩': 'ondemand-video',
        '异世界': 'travel-explore', '次元': 'view-in-ar', '动漫': 'animation', '新番': 'fiber-new', '漫画': 'menu-book',
        '风之': 'air', '喵': 'pets', '二次元': 'toys',
        
        # Dianshiju (TV Shows)
        '美剧': 'flag-circle', '韩剧': 'music-video', '日剧': 'landscape', '泰剧': 'wb-sunny', '短剧': 'view-carousel',
        '剧集': 'video-collection', '电视': 'tv', '连载': 'format-list-numbered',
        
        # Jilupian (Documentaries)
        '纪录': 'history-edu', '探索': 'travel-explore', '自然': 'nature', '地理': 'map', '科学': 'science',
        '历史': 'history', '人文': 'accessibility', '文献': 'library-books',
        
        # Zimu (Subtitles)
        '字幕': 'subtitles', '伪射手': 'gps-fixed', 'subhd': 'closed-caption', '库': 'inventory', '翻译': 'translate',
        '英文字幕': 'explicit', '听译': 'hearing',

        # Tiyu (Sports)
        '体育': 'sports', '足球': 'sports-soccer', '篮球': 'sports-basketball', '直播': 'live-tv', '赛事': 'emoji-events',
        '看球': 'sports-volleyball', '网球': 'sports-tennis', '电竞': 'sports-esports', '吧': 'sports-bar',

        # App/Tools
        'app': 'apps', '工具': 'build', '软件': 'terminal', '安卓': 'android', '苹果': 'apple', '盘': 'cloud-sync',
        '网盘': 'cloud-download', '聚合': 'hub', '磁力': 'magnet', '种子': 'grass', '解析': 'auto-awesome'
    }
    
    # 扩大到 150+ 个高清无重复的泛用图标，涵盖科技、媒体、自然、几何图形等，适合极客风
    unique_fallbacks = [
        # Media & Playback (40+)
        'videocam', 'camera-roll', 'movie-edit', 'movie-filter', 'video-camera-back',
        'video-file', 'video-settings', 'missed-video-call', 'control-camera', 'camera-indoor',
        'play-arrow', 'play-circle', 'slow-motion-video', 'slideshow', 'recent-actors',
        'art-track', 'featured-video', 'video-label', 'branding-watermark', 'picture-in-picture',
        'switch-video', 'add-to-queue', 'airplay', 'closed-caption-off', 'album',
        'games', 'equalizer', 'radio', 'volume-up', 'surround-sound',
        'music-video', 'queue-music', 'library-music', 'playlist-play', 'video-library',
        'movie', 'theaters', 'live-tv', 'tv', 'ondemand-video', 'subscriptions',
        'desktop-mac', 'monitor', 'laptop-mac', 'tablet-mac', 'smartphone',
        
        # Tech & UI Components (40+)
        'lightbulb', 'bolt', 'flash-on', 'wifi-tethering', 'router', 'dns', 'developer-board',
        'memory', 'storage', 'data-usage', 'analytics', 'bar-chart', 'pie-chart', 'timeline',
        'trending-up', 'insights', 'api', 'bug-report', 'code', 'build', 'gavel', 'handyman',
        'settings', 'tune', 'filter-list', 'sort', 'category', 'grid-view', 'view-comfy',
        'view-module', 'view-quilt', 'view-sidebar', 'dashboard', 'layers', 'widgets', 'apps',
        'hub', 'share', 'broadcast-on-personal', 'wifi-channel', 'rss-feed',
        
        # Devices & Audio (20+)
        'headset', 'mic', 'speaker', 'surround-sound', 'hearing', 'graphic-eq', 'keyboard-voice',
        'router', 'scanner', 'keyboard', 'mouse', 'cast', 'cast-connected', 'chromecast-device',
        'gamepad', 'toys', 'camera-alt', 'photo-camera', 'lens', 'panorama',
        
        # Creative & Science (20+)
        'palette', 'brush', 'color-lens', 'format-paint', 'auto-awesome-mosaic', 'blur-on',
        'bubble-chart', 'masks', 'science', 'biotech', 'catching-pokemon', 'cruelty-free',
        'diamond', 'electric-bolt', 'workspace-premium', 'military-tech', 'rocket',
        'satellite-alt', 'radar', 'sensors',
        
        # Abstract & Geometry (30+)
        'interests', 'extension', 'category', 'token', 'Generating-tokens', 'diversity-1',
        'diversity-2', 'groups', 'forum', 'chat-bubble', 'question-answer', 'contactless',
        'fingerprint', 'verified', 'security', 'shield', 'vpn-key', 'key', 'lock',
        'all-inclusive', 'eco', 'compost', 'wb-twilight', 'wb-incandescent', 'flaky',
        'brightness-auto', 'brightness-high', 'contrast', 'flare', 'tonality'
    ]
    random.shuffle(unique_fallbacks)
    
    card_pattern = re.compile(r'(<div class="resource-card">.*?</a>\s*</div>)', re.DOTALL)
    
    used_icons = set()
    
    for filename in files:
        filepath = os.path.join('/Users/beck/movie-navigation', filename)
        if not os.path.exists(filepath):
            continue
            
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        def card_repl(match):
            card_html = match.group(1)
            name_match = re.search(r'<div class="resource-name">([^<]+)</div>', card_html)
            site_name = name_match.group(1).lower() if name_match else ""
            
            # Find an icon
            matched_icon = None
            for kw, icon_name in keyword_map.items():
                if kw in site_name:
                    matched_icon = icon_name
                    break
            
            # If no keyword match or already heavily used, try to give it a unique fallback
            if not matched_icon or matched_icon in used_icons:
                if unique_fallbacks:
                    # Pop until we find one that definitely hasn't been used at all
                    while unique_fallbacks:
                        candidate = unique_fallbacks.pop(0)
                        if candidate not in used_icons:
                            matched_icon = candidate
                            break
                    if not matched_icon:
                        matched_icon = 'movie' # absolute fallback
                else:
                    matched_icon = 'movie' # absolute fallback
                    
            used_icons.add(matched_icon)
            
            save_path = os.path.join(icons_dir, f"{matched_icon}.svg")
            success = download_material_symbol(matched_icon, save_path)
            
            if success:
                new_src = f"assets/icons/material/{matched_icon}.svg"
            else:
                new_src = "assets/icons/material/movie.svg"
                
            card_html = re.sub(
                r'<img class="ui-icon material-local" src="[^"]+" alt="">',
                f'<img class="ui-icon material-local" src="{new_src}" alt="">',
                card_html
            )
            return card_html
            
        new_content = card_pattern.sub(card_repl, content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
            
        print(f"Processed file: {filename}")

if __name__ == "__main__":
    process_html_files()
