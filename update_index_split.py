import os
import re

def update_index():
    filepath = '/Users/beck/movie-navigation/index.html'
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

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
        '#': ('explore', 'bg-index')
    }

    # Split the HTML by hub-card to isolate each card completely
    parts = content.split('<div class="hub-card">')
    
    new_parts = [parts[0]] # The header part before any cards
    
    for card_html in parts[1:]:
        # Determine category by finding the href inside btn-primary
        # e.g., <a href="dongman.html" class="btn-primary">
        href_match = re.search(r'href="([^"]+)"', card_html)
        cat_link = href_match.group(1) if href_match else '#'
        
        icon_name, glow_class = category_map.get(cat_link, ('movie', 'bg-streaming'))
        
        # 1. Update the icon div container correctly
        card_html = re.sub(
            r'<div class="hub-card-icon [^"]+"[^>]*>',
            f'<div class="resource-icon {glow_class}" aria-hidden="true" style="margin-bottom:0; width:48px; height:48px; flex-shrink:0;">',
            card_html
        )
        
        # 2. Update the img tags (there are two: one in header, one in button)
        card_html = re.sub(
            r'<img class="ui-icon"[\s\r\n]*src="[^"]+"[^>]*>',
            f'<img class="ui-icon material-local" src="assets/icons/material/{icon_name}.svg" alt="" aria-hidden="true">',
            card_html
        )
        
        new_parts.append(card_html)
        
    new_content = '<div class="hub-card">'.join(new_parts)
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(new_content)
        
    print("Updated index.html robustly")

if __name__ == "__main__":
    update_index()
