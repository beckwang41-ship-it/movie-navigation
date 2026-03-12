import os
import re
import urllib.request
import time
import urllib.parse
import random

def ensure_dir(d):
    if not os.path.exists(d):
        os.makedirs(d)

def download_material_symbol(icon_name, save_path):
    if os.path.exists(save_path):
        return True
        
    url = f"https://api.iconify.design/material-symbols/{icon_name}.svg?color=white&width=32&height=32"
    
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as response:
            svg_data = response.read().decode('utf-8')
            # The iconify API returns the svg with currentColor usually, but we forced color=white
            with open(save_path, 'w', encoding='utf-8') as f:
                f.write(svg_data)
        print(f"Downloaded: {icon_name}.svg")
        time.sleep(0.05)
        return True
    except Exception as e:
        print(f"Failed to find material symbol for '{icon_name}': {e}")
        return False

def process_html_files():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    icons_dir = '/Users/beck/movie-navigation/assets/icons/material'
    ensure_dir(icons_dir)
    
    # Material symbols names
    keyword_map = {
        '猫': 'cruelty-free', '机': 'smart-toy', '厂': 'factory', '狗': 'pets', '家': 'home', '世界': 'public',
        '星': 'star', '神': 'bolt', '云': 'cloud', 'bt': 'download', '下载': 'file-download',
        '搜索': 'search', '搜': 'manage-search', '网': 'language', '狂': 'local-fire-department', '快': 'bolt',
        '空': 'rocket-launch', '解析': 'auto-fix-high', '导': 'explore', '影': 'movie', '剧': 'live-tv',
        '4k': '4k', '高清': 'hd', '蓝光': 'album', '字幕': 'subtitles',
        '体育': 'sports-soccer', '球': 'sports-basketball', '乐': 'music-note', '音': 'headphones',
        '漫': 'theater-comedy', '书': 'menu-book', '学': 'school', '图': 'image',
        '客': 'group', '人': 'person', '黑': 'dark-mode', '老': 'history', '新': 'new-releases',
        '网飞': 'smart-display', '奈飞': 'smart-display', '苹果': 'apple', '牛': 'agriculture',
        '色': 'palette', '蛋': 'egg', '帆': 'sailing', '指南': 'map', '魔法': 'auto-awesome',
        '看': 'visibility', '视': 'tv', '频': 'videocam', '金': 'emoji-events', '欧乐': 'globe',
        '泥巴': 'coffee', '华人': 'groups', '大米': 'rice-bowl', '多瑙': 'waves', '先': 'verified'
    }
    
    generic_icons = ['movie', 'movie-filter', 'local-movies', 'theaters', 'video-library', 'subscriptions', 'play-circle', 'ondemand-video']
    
    # Regex to capture the entire resource card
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
            for kw, icon_name in keyword_map.items():
                if kw in site_name:
                    matched_icon = icon_name
                    break
            
            if not matched_icon:
                matched_icon = random.choice(generic_icons)
                
            # Download it
            save_path = os.path.join(icons_dir, f"{matched_icon}.svg")
            success = download_material_symbol(matched_icon, save_path)
            
            if success:
                new_src = f"assets/icons/material/{matched_icon}.svg"
            else:
                # Fallback
                download_material_symbol('movie', os.path.join(icons_dir, 'movie.svg'))
                new_src = "assets/icons/material/movie.svg"
                
            # Now we need to reconstruct the inner `<div class="resource-icon bg-xxx">` block
            # In our previous step we added `class="fluent-3d"` to the img. We'll change it back to `ui-icon material-local`
            # The glow classes (bg-streaming etc) should remain untouched.
            
            card_html = re.sub(
                r'<img class="fluent-3d" src="[^"]+" alt="">',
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
