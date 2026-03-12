import os
import re
import urllib.request
import time
import random

def ensure_dir(d):
    if not os.path.exists(d):
        os.makedirs(d)

def download_lucide_icon(icon_name, save_path):
    if os.path.exists(save_path):
        return True
    url = f"https://cdn.jsdelivr.net/npm/lucide-static@0.354.0/icons/{icon_name}.svg"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as response:
            svg_data = response.read().decode('utf-8')
            with open(save_path, 'w', encoding='utf-8') as f:
                f.write(svg_data)
        print(f"Downloaded: {icon_name}.svg")
        time.sleep(0.05)
        return True
    except Exception as e:
        print(f"Failed to download {icon_name}: {e}")
        return False

def process_html_files():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    icons_dir = '/Users/beck/movie-navigation/assets/icons/lucide'
    ensure_dir(icons_dir)
    
    keyword_map = {
        '猫': 'cat', '机': 'bot', '厂': 'factory', '狗': 'dog', '家': 'home', '世界': 'globe',
        '星': 'star', '神': 'zap', '云': 'cloud', 'bt': 'hard-drive-download', '下载': 'download',
        '搜索': 'search', '搜': 'telescope', '网': 'network', '狂': 'flame', '快': 'zap',
        '空': 'rocket', '解析': 'wand-2', '导': 'compass', '影': 'film', '剧': 'tv',
        '4k': 'monitor-play', '高清': 'tv-2', '蓝光': 'disc', '字幕': 'subtitles',
        '体育': 'trophy', '球': 'dribbble', '乐': 'music', '音': 'headphones',
        '漫': 'sparkles', '书': 'book', '学': 'graduation-cap', '图': 'image',
        '客': 'users', '人': 'user', '黑': 'moon', '老': 'history', '新': 'sparkles',
        '网飞': 'clapperboard', '奈飞': 'clapperboard', '苹果': 'apple', '牛': 'box',
        '色': 'palette', '蛋': 'egg', '帆': 'sailboat', '指南': 'map', '魔法': 'wand-2',
        '看': 'eye', '视': 'monitor', '频': 'video', '金': 'award', '欧乐': 'globe', '泥巴': 'coffee',
        '华人': 'users', '大米': 'wheat', '多瑙': 'waves', '先': 'user-check', '音范': 'music'
    }
    
    generic_icons = ['film', 'clapperboard', 'tv', 'monitor-play', 'video', 'projector', 'ticket', 'play-circle', 'play', 'camera']
    
    # We will match the whole resource-card div
    card_pattern = re.compile(r'(<div class="resource-card">.*?</a>\s*</div>)', re.DOTALL)
    
    for filename in files:
        filepath = os.path.join('/Users/beck/movie-navigation', filename)
        if not os.path.exists(filepath):
            continue
            
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        def card_repl(match):
            card_html = match.group(1)
            
            # Extract site name
            name_match = re.search(r'<div class="resource-name">([^<]+)</div>', card_html)
            site_name = name_match.group(1).lower() if name_match else ""
            
            # Find an icon
            matched_icon = None
            for kw, icon in keyword_map.items():
                if kw in site_name:
                    matched_icon = icon
                    break
            
            if not matched_icon:
                matched_icon = random.choice(generic_icons)
                
            # Download it
            save_path = os.path.join(icons_dir, f"{matched_icon}.svg")
            success = download_lucide_icon(matched_icon, save_path)
            
            if success:
                new_src = f"assets/icons/lucide/{matched_icon}.svg"
            else:
                new_src = "assets/icons/ui-rocket.svg"
                
            # Replace the img tag in this card
            card_html = re.sub(
                r'<img class="ui-icon" src="assets/icons/[^"]+" alt="">',
                f'<img class="ui-icon" src="{new_src}" alt="">',
                card_html
            )
            return card_html
            
        new_content = card_pattern.sub(card_repl, content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
            
        print(f"Processed file: {filename}")

if __name__ == "__main__":
    process_html_files()
