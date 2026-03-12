import os
import re
import urllib.request
import time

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

def update_index():
    filepath = '/Users/beck/movie-navigation/index.html'
    icons_dir = '/Users/beck/movie-navigation/assets/icons/material'
    ensure_dir(icons_dir)
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Define the mapping for categories based on the link or title in index.html
    # And map them to a beautiful glow class
    category_map = {
        'dianshiju.html': ('live-tv', 'bg-streaming'),
        'dongman.html': ('animation', 'bg-index'),
        'manhua.html': ('menu-book', 'bg-resource'),
        'dianzishu.html': ('local-library', 'bg-global'),
        'tiyu.html': ('sports-soccer', 'bg-hot'),
        'yingshi.html': ('movie', 'bg-streaming'),
        'jilupian.html': ('history-edu', 'bg-ai'),
        'zimu.html': ('subtitles', 'bg-download'),
        'app.html': ('apps', 'bg-bt'),
        '#': ('explore', 'bg-index') # 综合导航 (usually points to `#` or similar)
    }

    # First, download all needed icons
    for icon_name, _ in category_map.values():
        save_path = os.path.join(icons_dir, f"{icon_name}.svg")
        download_material_symbol(icon_name, save_path)
    
    # regex to find hub-cards
    card_pattern = re.compile(r'(<div class="hub-card">.*?</div>\s*</div>)', re.DOTALL)
    
    def card_repl(match):
        card_html = match.group(1)
        
        # See if there's an href to figure out category
        href_match = re.search(r'href="([^"]+)"', card_html)
        cat_link = href_match.group(1) if href_match else '#'
        
        icon_name, glow_class = category_map.get(cat_link, ('movie', 'bg-streaming'))
        
        # 1. Update the icon div container
        card_html = re.sub(
            r'<div class="hub-card-icon [^"]+"[^>]*>',
            f'<div class="resource-icon {glow_class}" aria-hidden="true" style="margin-bottom:0; width:48px; height:48px;">',
            card_html
        )
        
        # 2. Update the img tag handling newlines and other attributes properly
        card_html = re.sub(
            r'<img class="ui-icon"[\s\r\n]*src="[^"]+"[^>]*>',
            f'<img class="ui-icon material-local" src="assets/icons/material/{icon_name}.svg" alt="" aria-hidden="true">',
            card_html
        )
        
        return card_html
        
    new_content = card_pattern.sub(card_repl, content)
    
    # Also fix the top nav buttons if necessary, or just leave them. The user focuses on the main category cards.
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(new_content)
        
    print("Updated index.html")

if __name__ == "__main__":
    update_index()
