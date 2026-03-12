import os
import re
import urllib.request
import time
import urllib.parse
import random

def ensure_dir(d):
    if not os.path.exists(d):
        os.makedirs(d)

def download_fluent_3d_icon(fluent_name, save_path):
    if os.path.exists(save_path):
        return True
        
    url_name = urllib.parse.quote(fluent_name)
    file_name = fluent_name.lower().replace(' ', '_') + "_3d.png"
    url = f"https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/{url_name}/3D/{file_name}"
    
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as response:
            data = response.read()
            with open(save_path, 'wb') as f:
                f.write(data)
        print(f"Downloaded: {fluent_name} (3D)")
        time.sleep(0.05)
        return True
    except urllib.error.HTTPError as e:
        print(f"Failed to find 3D emoji for '{fluent_name}' at {url}")
        return False
    except Exception as e:
        print(f"Error: {e}")
        return False

def process_html_files():
    files = ['yingshi.html', 'dongman.html', 'dianshiju.html', 'app.html', 'jilupian.html', 'zimu.html', 'tiyu.html']
    icons_dir = '/Users/beck/movie-navigation/assets/icons/3d'
    ensure_dir(icons_dir)
    
    # Precise fluent-emoji folder names
    keyword_map = {
        '猫': 'Cat', '机': 'Robot', '厂': 'Factory', '狗': 'Dog', '家': 'House', '世界': 'Globe showing Americas',
        '星': 'Star', '神': 'High voltage', '云': 'Cloud', 'bt': 'Floppy disk', '下载': 'Inbox tray',
        '搜索': 'Magnifying glass tilted right', '搜': 'Telescope', '网': 'Satellite antenna', '狂': 'Fire', '快': 'High voltage',
        '空': 'Rocket', '解析': 'Magic wand', '导': 'Compass', '影': 'Clapper board', '剧': 'Television',
        '4k': 'Desktop computer', '高清': 'Television', '蓝光': 'Optical disk', '字幕': 'Speech balloon',
        '体育': 'Trophy', '球': 'Soccer ball', '乐': 'Musical note', '音': 'Headphone',
        '漫': 'Sparkles', '书': 'Books', '学': 'Graduation cap', '图': 'Framed picture',
        '客': 'People hugging', '人': 'Person', '黑': 'New moon', '老': 'Hourglass not done', '新': 'Sparkles',
        '网飞': 'Popcorn', '奈飞': 'Popcorn', '苹果': 'Red apple', '牛': 'Cow',
        '色': 'Artist palette', '蛋': 'Egg', '帆': 'Sailboat', '指南': 'Map', '魔法': 'Magic wand',
        '看': 'Eyes', '视': 'Television', '频': 'Video camera', '金': 'Trophy', '欧乐': 'Globe showing Europe-Africa',
        '泥巴': 'Hot beverage', '华人': 'People hugging', '大米': 'Sheaf of rice', '多瑙': 'Water wave', '先': 'Check mark button'
    }
    
    generic_icons = ['Film frames', 'Clapper board', 'Television', 'Video camera', 'Popcorn', 'Ticket', 'Film projector']
    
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
            matched_fluent_name = None
            for kw, fluent_name in keyword_map.items():
                if kw in site_name:
                    matched_fluent_name = fluent_name
                    break
            
            if not matched_fluent_name:
                matched_fluent_name = random.choice(generic_icons)
                
            # Download it
            file_name = matched_fluent_name.lower().replace(' ', '_') + "_3d.png"
            save_path = os.path.join(icons_dir, file_name)
            
            success = download_fluent_3d_icon(matched_fluent_name, save_path)
            
            if success:
                new_src = f"assets/icons/3d/{file_name}"
            else:
                # Fallback to popcorn
                download_fluent_3d_icon('Popcorn', os.path.join(icons_dir, 'popcorn_3d.png'))
                new_src = "assets/icons/3d/popcorn_3d.png"
                
            # Reconstruct the resource-icon div to strip vibrant classes and rely on base class
            # We want: <div class="resource-icon"><img class="fluent-3d" src="..." alt=""></div>
            card_html = re.sub(
                r'<div class="resource-icon[^>]*><img[^>]*></div>',
                f'<div class="resource-icon" aria-hidden="true"><img class="fluent-3d" src="{new_src}" alt=""></div>',
                card_html
            )
            return card_html
            
        new_content = card_pattern.sub(card_repl, content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
            
        print(f"Processed file: {filename}")

if __name__ == "__main__":
    process_html_files()
